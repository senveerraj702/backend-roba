import time
import sys
import json

# Try importing gpiozero with mock fallback for laptop development
try:
    from gpiozero import AngularServo, LED, Button, OutputDevice, Device
    MOCK_MODE = False
    
    # Try connecting to pigpiod daemon with fallback
    try:
        from gpiozero.pins.pigpio import PiGPIOFactory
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
    print("WARNING: gpiozero not found. Running in MOCK/DRY-RUN mode for Mouth.")
    print("No physical servos will move, but the web UI will function fully.")
    print("To run on a Raspberry Pi, run: pip3 install gpiozero")
    print("="*60 + "\n")
    MOCK_MODE = True
    
    # Mock classes for local laptop development
    class AngularServo:
        def __init__(self, pin, min_angle=0, max_angle=180, min_pulse_width=0.0005, max_pulse_width=0.0025):
            self.pin = pin
            self.angle = 90
            
    class LED:
        def __init__(self, pin):
            self.pin = pin
        def on(self): pass
        def off(self): pass
        
    class Button:
        def __init__(self, pin, pull_up=True):
            self.pin = pin
            self.value = 1
            
    class OutputDevice:
        def __init__(self, pin):
            self.pin = pin
        def on(self): pass
        def off(self): pass

led = LED(25)
mode = Button(28, pull_up=True)
SDA = OutputDevice(16)
SCL = OutputDevice(17)
BSDA = OutputDevice(18)
BSCL = OutputDevice(19)

# --- ServoConfig Class ---
class SCFG:
    def __init__(self, pin_id, limits):
        # SG90/MG90S standard duty cycles map to 0.5ms (0 deg) to 2.5ms (180 deg)
        self.servo = AngularServo(
            pin_id, 
            min_angle=0, 
            max_angle=180, 
            min_pulse_width=0.5/1000, 
            max_pulse_width=2.5/1000
        )
        self.start, self.end = limits
        self.angle = self.start
        self.direction = 1  # Forward initially

    def move(self, angle):
        clamped_angle = max(0, min(180, angle))
        self.servo.angle = clamped_angle

    def step(self, step_size=1):
        # Calculate current step direction based on start vs end
        step = step_size if self.start < self.end else -step_size
        self.angle += self.direction * step

        # Reverse direction if past bounds
        if (self.direction == 1 and (
                (step > 0 and self.angle >= self.end) or (step < 0 and self.angle <= self.end))):
            self.angle = self.end
            self.direction = -1
        elif (self.direction == -1 and (
                (step > 0 and self.angle <= self.start) or (step < 0 and self.angle >= self.start))):
            self.angle = self.start
            self.direction = 1

        self.move(self.angle)

# --- Servo Setup ---
servos = {
    "JL": SCFG(4, (90,50)),
    "JR": SCFG(5, (90,130)),
    "LUL": SCFG(6, (80,100)),
    "LUR": SCFG(7, (80,100)),
    "LLL": SCFG(8, (10,170)),
    "LLR": SCFG(9, (80,100)),
    "CUL": SCFG(10, (80,100)),
    "CUR": SCFG(11, (80,100)),
    "CLL": SCFG(12, (80,100)),
    "CLR": SCFG(13, (80,100)),
    "TON": SCFG(14, (80,100)),
    "EXA": SCFG(15, (80,100)),
}

poses = {
    "mouth_closed": {
        "JL": 90, "JR": 90
    },
    "mouth_open": {
        "JL": 50, "JR": 130
    },
    "lips_down": {
        "LUL": 110, "LUR": 70, "LLL": 55, "LLR": 110
    },
    "lips_up": {
        "LUL": 40, "LUR": 140, "LLL": 110, "LLR": 60
    },
    "tongue_down": {
        "TON": 130
    },
    "tongue_up": {
        "TON": 55
    },
    "smile": {
        "CUL": 60, "CUR": 105, "CLL": 90, "CLR": 90
    },
    "frown": {
        "CUL": 100, "CUR": 75, "CLL": 90, "CLR": 90
    },    
    "wide": {
        "CUL": 65, "CUR": 105, "CLL": 120, "CLR": 65
    },
    "narrow": {
        "CUL": 90, "CUR": 80, "CLL": 90, "CLR": 90
    },
}

# --- Apply Pose Function ---
def apply_pose(pose_name):
    if pose_name in poses:
        for servo_name, angle in poses[pose_name].items():
            servos[servo_name].move(angle)
    else:
        print(f"Pose {pose_name} not found!")        

print("Mouth stdin listener online", flush=True)

SDA.off()
SCL.off()
BSDA.off()
BSCL.off()
apply_pose("mouth_closed")
apply_pose("tongue_down")
apply_pose("narrow")

while True:
    try:
        line = sys.stdin.readline()
        if not line:
            continue
        command = line.strip()
        if not command:
            continue
            
        # Parse custom JSON servo values
        if command.startswith('{') and command.endswith('}'):
            data = json.loads(command)
            for k, v in data.items():
                if k in servos:
                    servos[k].move(int(v))
        else:
            # Handle default text commands
            if command == "on":
                led.on()
            elif command == "off":
                led.off()
            elif command == "eyes_move": 
                SDA.on()
                SCL.on()
            elif command == "eyes_open": 
                SDA.on()
                SCL.off()
            elif command == "eyes_close": 
                SDA.off()
                SCL.off()
            elif command == "brows_up": 
                BSDA.on()
                BSCL.on()
            elif command == "brows_down": 
                BSDA.off()
                BSCL.off()
            elif command == "brows_happy": 
                BSDA.off()
                BSCL.on()
            elif command == "brows_angry": 
                BSDA.on()
                BSCL.off()
            elif command == "mouth_closed":
                apply_pose("mouth_closed")
            elif command == "mouth_open":
                apply_pose("mouth_open")
            elif command == "lips_down":
                apply_pose("lips_down")
            elif command == "lips_up":
                apply_pose("lips_up")
            elif command == "tongue_down":
                apply_pose("tongue_down")
            elif command == "tongue_up":
                apply_pose("tongue_up")
            elif command == "smile":
                apply_pose("smile")
            elif command == "frown":
                apply_pose("frown")      
            elif command == "wide":
                apply_pose("wide")     
            elif command == "narrow":
                apply_pose("narrow")     
            else:
                print("Unknown command")
    except Exception as e:
        print("Error:", e, file=sys.stderr, flush=True)
