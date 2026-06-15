"""
ROBOSA ROBOTIC EYE CONTROL BACKEND (stdin integration)
"""

import time
import random
import threading
import sys
import json

# Import standard Raspberry Pi GPIO and Web libraries
try:
    from gpiozero import AngularServo, DigitalInputDevice, Device
    MOCK_MODE = False
    
    # Try connecting to pigpiod daemon with fallback
    try:
        from gpiozero.pins.pigpio import PiGPIOFactory
        # Specify host and port (default is localhost:8888)
        Device.pin_factory = PiGPIOFactory(host='localhost', port=8888)
        print("Successfully connected to pigpiod. Using PiGPIOFactory for hardware-timed PWM.")
    except Exception as e:
        print("\n" + "="*60)
        print(f"WARNING: pigpiod daemon connection failed: {e}")
        print("Falling back to default (RPi.GPIO / Native) software PWM factory.")
        print("If you want jitter-free movement, make sure pigpiod is running: 'sudo systemctl start pigpiod'")
        print("="*60 + "\n")
except ImportError:
    print("\n" + "="*60)
    print("WARNING: gpiozero not found. Running in MOCK/DRY-RUN mode.")
    print("No physical servos will move, but the web UI will function fully.")
    print("To run on a Raspberry Pi, run: pip3 install gpiozero")
    print("="*60 + "\n")
    MOCK_MODE = True
    
    # Mock classes for local laptop development
    class AngularServo:
        def __init__(self, pin, min_angle=0, max_angle=180, min_pulse_width=0.0005, max_pulse_width=0.0025):
            self.pin = pin
            self.angle = 90
            
    class DigitalInputDevice:
        def __init__(self, pin, pull_up=False):
            self.pin = pin
            self.value = 0

try:
    from flask import Flask, jsonify, request, render_template
    from flask_cors import CORS
except ImportError:
    Flask = None

# Compatibility classes to mimic MicroPython classes on Raspberry Pi
class Pin:
    IN = "IN"
    PULL_UP = "PULL_UP"
    
    def __init__(self, pin_num, direction=IN, pull=None):
        pull_up = (pull == Pin.PULL_UP)
        self.device = DigitalInputDevice(pin_num, pull_up=pull_up)
        
    def value(self):
        return 1 if self.device.value else 0

class Servo:
    def __init__(self, pin_id):
        # SG90/MG90S standard duty cycles map to 0.5ms (0 deg) to 2.5ms (180 deg)
        self.servo = AngularServo(pin_id, min_angle=0, max_angle=180,
                                  min_pulse_width=0.5/1000, max_pulse_width=2.5/1000)
        self.is_active = True
        
    def write(self, angle):
        if not self.is_active:
            self.servo.detach()
            return
        clamped_angle = max(0, min(180, angle))
        self.servo.angle = clamped_angle

    def set_active(self, active):
        self.is_active = active
        if not active:
            self.servo.detach()

# MicroPython compatibility helper for sleeps
if not hasattr(time, 'sleep_ms'):
    time.sleep_ms = lambda ms: time.sleep(ms / 1000.0)

# --- Physical Override Configuration ---
PHYSICAL_OVERRIDE_ENABLED = False

# Set up the switches and pins using the compatibility wrapper
enable = Pin(23, Pin.IN, Pin.PULL_UP)
mode = Pin(24, Pin.IN, Pin.PULL_UP)
SDA = Pin(25, Pin.IN, Pin.PULL_UP)
SCL = Pin(12, Pin.IN, Pin.PULL_UP)

# Define servos
servos = {
    "LR": Servo(pin_id=17),
    "UD": Servo(pin_id=27),
    "TL": Servo(pin_id=6),
    "BL": Servo(pin_id=26),
    "TR": Servo(pin_id=22),
    "BR": Servo(pin_id=5),
}

servo_limits = {
    "LR": (40, 140, 90),   # Min, Max, Ideal
    "UD": (0, 60, 20),
    "TL": (90, 20, 90),
    "BL": (20, 90, 20),
    "TR": (90, 180, 90),
    "BR": (80, 10, 80),
}

# --- Shared Web & Hardware State ---
state = {
    "mode": "manual",  # Options: manual, auto, open, closed, calibrate
    "angles": {
        "LR": 90,
        "UD": 20,
        "TL": 90,
        "BL": 20,
        "TR": 90,
        "BR": 80,
    },
    "active_servos": {
        "LR": True,
        "UD": True,
        "TL": True,
        "TR": True,
        "BL": True,
        "BR": True,
    },
    "trim": 11000
}
state_lock = threading.Lock()
blink_event = threading.Event()

def apply_angles(angles):
    servos["LR"].write(angles["LR"])
    servos["UD"].write(angles["UD"])
    servos["TL"].write(angles["TL"])
    servos["BL"].write(angles["BL"])
    servos["TR"].write(angles["TR"])
    servos["BR"].write(angles["BR"])

def get_lid_closed_open(servo):
    min_ang, max_ang, ideal_ang = servo_limits[servo]
    if servo in ("TL", "TR"):
        # Upper lids: min is closed, max is open
        return min_ang, max_ang
    else:
        # Lower lids: max is closed, min is open
        return max_ang, min_ang

def calibrate():
    for name, servo in servos.items():
        servo.write(90)
    with state_lock:
        for k in state['angles'].keys():
            state['angles'][k] = 90

def neutral():
    for name, servo in servos.items():
        ideal_val = servo_limits[name][2]
        servo.write(ideal_val)
    with state_lock:
        for k in state['angles'].keys():
            state['angles'][k] = int(servo_limits[k][2])

def blink():
    lids = ["TL", "TR", "BL", "BR"]
    for servo in lids:
        closed_ang, open_ang = get_lid_closed_open(servo)
        servos[servo].write(closed_ang)

def control_ud_and_lids(ud_angle):
    ud_min, ud_max, ud_ideal = servo_limits["UD"]
    
    # Calculate eyeball vertical progress (0 at min/down, 1 at max/up)
    ud_progress = (ud_angle - ud_min) / (ud_max - ud_min) if (ud_max - ud_min) != 0 else 0
    
    # TL/TR (Upper Left / Right)
    tl_closed, tl_open = get_lid_closed_open("TL")
    tr_closed, tr_open = get_lid_closed_open("TR")
    tl_target = tl_open + (1 - ud_progress) * 0.8 * (tl_closed - tl_open)
    tr_target = tr_open + (1 - ud_progress) * 0.8 * (tr_closed - tr_open)
    
    # BL/BR (Lower Left / Right)
    bl_closed, bl_open = get_lid_closed_open("BL")
    br_closed, br_open = get_lid_closed_open("BR")
    bl_target = bl_open + ud_progress * 0.4 * (bl_closed - bl_open)
    br_target = br_open + ud_progress * 0.4 * (br_closed - br_open)
   
    servos["UD"].write(ud_angle)
    servos["TL"].write(tl_target)
    servos["TR"].write(tr_target)
    servos["BL"].write(bl_target)
    servos["BR"].write(br_target)

    # Sync computed values back to Web state
    with state_lock:
        state['angles']['UD'] = int(ud_angle)
        state['angles']['TL'] = int(tl_target)
        state['angles']['TR'] = int(tr_target)
        state['angles']['BL'] = int(bl_target)
        state['angles']['BR'] = int(br_target)

# --- Hardware Loop Daemon ---
def control_thread():
    global state
    
    while True:
        try:
            # 1. Handle Immediate UI Actions (e.g. Blink trigger)
            if blink_event.is_set():
                blink()
                time.sleep(0.15)
                # Restore state after blink
                with state_lock:
                    current_mode = state['mode']
                    current_angles = state['angles'].copy()
                if current_mode == 'manual':
                    apply_angles(current_angles)
                elif current_mode == 'open' or current_mode == 'neutral':
                    neutral()
                elif current_mode == 'closed':
                    blink()
                elif current_mode == 'calibrate':
                    calibrate()
                blink_event.clear()
                continue

            # 2. Process Active Mode
            with state_lock:
                current_mode = state['mode']
                current_angles = state['angles'].copy()
            
            if current_mode == 'manual':
                apply_angles(current_angles)
                time.sleep(0.02)  # 20ms refresh rate
                
            elif current_mode == 'auto':
                # Saccade / Random look emulation
                command = random.randint(0, 2)
                if command == 0:
                    blink()
                    time.sleep(0.05)
                elif command == 1:
                    blink()
                    time.sleep(0.06)
                    ud_rand = random.randint(servo_limits["UD"][0], servo_limits["UD"][1])
                    lr_rand = random.randint(servo_limits["LR"][0], servo_limits["LR"][1])
                    control_ud_and_lids(ud_rand)
                    servos["LR"].write(lr_rand)
                    with state_lock:
                        state['angles']['LR'] = lr_rand
                    time.sleep(random.randint(600, 1000) / 1000.0)
                elif command == 2:
                    ud_rand = random.randint(servo_limits["UD"][0], servo_limits["UD"][1])
                    lr_rand = random.randint(servo_limits["LR"][0], servo_limits["LR"][1])
                    control_ud_and_lids(ud_rand)
                    servos["LR"].write(lr_rand)
                    with state_lock:
                        state['angles']['LR'] = lr_rand
                    time.sleep(0.4)
                    
            elif current_mode == 'open':
                neutral()
                time.sleep(0.1)
                
            elif current_mode == 'closed':
                calibrate()
                time.sleep(0.1)
                
            elif current_mode == 'calibrate':
                calibrate()
                time.sleep(0.1)
            else:
                time.sleep(0.1)
                
        except Exception as e:
            time.sleep(0.5)

# --- Stdin Command Listener ---
def stdin_thread():
    print("Eyes stdin listener online", flush=True)
    while True:
        try:
            line = sys.stdin.readline()
            if not line:
                break
            cmd = line.strip()
            if not cmd:
                continue

            # Check if JSON command
            if cmd.startswith('{') and cmd.endswith('}'):
                data = json.loads(cmd)
                with state_lock:
                    if 'mode' in data:
                        state['mode'] = data['mode']
                    if 'angles' in data:
                        for k, v in data['angles'].items():
                            if k in state['angles']:
                                state['angles'][k] = int(v)
                        
                        # Apply limits & movements
                        if state['mode'] == 'manual':
                            if 'UD' in data['angles']:
                                control_ud_and_lids(int(data['angles']['UD']))
                            if 'LR' in data['angles']:
                                servos["LR"].write(int(data['angles']['LR']))
                            
                            # Eyelids overrides
                            for lid in ["TL", "BL", "TR", "BR"]:
                                if lid in data['angles']:
                                    servos[lid].write(int(data['angles'][lid]))
            elif cmd == "blink":
                blink_event.set()
            elif cmd == "neutral" or cmd == "open":
                with state_lock:
                    state['mode'] = 'open'
                neutral()
            elif cmd == "closed":
                with state_lock:
                    state['mode'] = 'closed'
                calibrate()
            elif cmd == "auto":
                with state_lock:
                    state['mode'] = 'auto'
            elif cmd == "manual":
                with state_lock:
                    state['mode'] = 'manual'
        except Exception as e:
            print(f"Error parsing stdin: {e}", file=sys.stderr, flush=True)

# --- Flask Server setup (Standalone mode fallback) ---
app = None
if Flask is not None:
    app = Flask(__name__, template_folder='templates', static_folder='static')
    CORS(app)

    @app.route('/api/status', methods=['GET'])
    def api_status():
        with state_lock:
            return jsonify({"status": "healthy", "state": state})

    @app.route('/api/state', methods=['POST'])
    def api_state():
        global state
        data = request.json
        with state_lock:
            if 'mode' in data:
                state['mode'] = data['mode']
            if 'angles' in data and state['mode'] == 'manual':
                for k, v in data['angles'].items():
                    if k in state['angles']:
                        state['angles'][k] = int(v)
        return jsonify({"status": "success", "state": state})

def start_server():
    if app:
        app.run(host='0.0.0.0', port=5001, debug=False, use_reloader=False)

if __name__ == '__main__':
    # Start hardware execution loop
    t_control = threading.Thread(target=control_thread, daemon=True)
    t_control.start()
    
    # Start stdin reader
    t_stdin = threading.Thread(target=stdin_thread, daemon=True)
    t_stdin.start()
    
    # Check if Flask web server is requested
    if len(sys.argv) > 1 and sys.argv[1] == '--web' and app:
        print("Starting ROBOSA Robotic Eye Web UI Server...")
        start_server()
    else:
        # Keep alive
        while True:
            time.sleep(1)
