const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const logger = require('../utils/logger');

const isWin = process.platform === 'win32';
const CALIBRATION_FILE = isWin
  ? path.join(__dirname, '../../src/config/calibration.json')
  : '/tmp/calibration.json';

// Default servo calibration profiles
const DEFAULT_CALIBRATION = {
  lips: {
    upperLipLeft: { min: 0, max: 180, current: 90 },
    upperLipRight: { min: 0, max: 180, current: 90 },
    lowerLipLeft: { min: 0, max: 180, current: 90 },
    lowerLipRight: { min: 0, max: 180, current: 90 },
    lipCornerLeft: { min: 0, max: 180, current: 90 },
    lipCornerRight: { min: 0, max: 180, current: 90 },
  },
  mouth: {
    jawOpenClose: { min: 0, max: 180, current: 90 },
    tongueExtend: { min: 0, max: 180, current: 90 },
    tongueTilt: { min: 0, max: 180, current: 90 },
  },
  eyes: {
    eyePan: { min: 0, max: 180, current: 90 },
    eyeTilt: { min: 0, max: 180, current: 90 },
    eyelidLeft: { min: 0, max: 180, current: 90 },
    eyelidRight: { min: 0, max: 180, current: 90 },
  }
};

// Singleton process variables
let mouthProcess = null;
let eyesProcess = null;

// Initialize hardware processes
const initHardwareDaemons = () => {
  const hardwareDir = path.join(__dirname, '../hardware');
  
  // 1. Mouth daemon
  const mouthPath = path.join(hardwareDir, 'mouth_control.py');
  if (fs.existsSync(mouthPath) && !mouthProcess) {
    logger.info(`[Servo Daemon] Starting mouth daemon: ${mouthPath}`);
    mouthProcess = spawn('python3', [mouthPath]);
    
    mouthProcess.stdout.on('data', (data) => {
      logger.info(`[mouth_control.py] ${data.toString().trim()}`);
    });
    
    mouthProcess.stderr.on('data', (data) => {
      logger.warn(`[mouth_control.py stderr] ${data.toString().trim()}`);
    });

    mouthProcess.on('error', (err) => {
      logger.error('Failed to spawn mouth control process.', err);
    });
  }

  // 2. Eyes daemon
  const eyesPath = path.join(hardwareDir, 'eyes_control.py');
  if (fs.existsSync(eyesPath) && !eyesProcess) {
    logger.info(`[Servo Daemon] Starting eyes daemon: ${eyesPath}`);
    eyesProcess = spawn('python3', [eyesPath]);
    
    eyesProcess.stdout.on('data', (data) => {
      logger.info(`[eyes_control.py] ${data.toString().trim()}`);
    });
    
    eyesProcess.stderr.on('data', (data) => {
      logger.warn(`[eyes_control.py stderr] ${data.toString().trim()}`);
    });

    eyesProcess.on('error', (err) => {
      logger.error('Failed to spawn eyes control process.', err);
    });
  }
};

// Start the daemons instantly
initHardwareDaemons();

const ensureConfigDir = () => {
  const dir = path.dirname(CALIBRATION_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const getCalibration = () => {
  ensureConfigDir();
  if (fs.existsSync(CALIBRATION_FILE)) {
    try {
      const data = fs.readFileSync(CALIBRATION_FILE, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      logger.error('Failed to parse calibration.json, reverting to defaults.', error);
      return DEFAULT_CALIBRATION;
    }
  }
  
  fs.writeFileSync(CALIBRATION_FILE, JSON.stringify(DEFAULT_CALIBRATION, null, 2), 'utf8');
  return DEFAULT_CALIBRATION;
};

const saveCalibration = (newCalibration) => {
  ensureConfigDir();
  const currentCalibration = getCalibration();
  
  for (const component of ['lips', 'mouth', 'eyes']) {
    if (newCalibration[component]) {
      for (const [key, val] of Object.entries(newCalibration[component])) {
        if (currentCalibration[component] && currentCalibration[component][key]) {
          if (val.min !== undefined) currentCalibration[component][key].min = Number(val.min);
          if (val.max !== undefined) currentCalibration[component][key].max = Number(val.max);
          if (val.current !== undefined) currentCalibration[component][key].current = Number(val.current);
        }
      }
    }
  }

  fs.writeFileSync(CALIBRATION_FILE, JSON.stringify(currentCalibration, null, 2), 'utf8');
  logger.info('Saved servo calibration profile update.');
  return currentCalibration;
};

const controlServos = async (component, values) => {
  const calibration = getCalibration();
  const componentCalib = calibration[component];
  
  if (!componentCalib) {
    throw new Error(`Invalid facial component: ${component}`);
  }

  const clampedValues = {};

  // Validate and clamp servo values
  for (const [key, val] of Object.entries(values)) {
    if (componentCalib[key]) {
      const { min, max } = componentCalib[key];
      const numericVal = Number(val);
      const clampedVal = Math.min(Math.max(numericVal, min), max);
      clampedValues[key] = clampedVal;
      componentCalib[key].current = clampedVal;
    }
  }

  // Save updated current positions back to file
  fs.writeFileSync(CALIBRATION_FILE, JSON.stringify(calibration, null, 2), 'utf8');

  // Push values to daemon process via stdin
  if ((component === 'lips' || component === 'mouth') && mouthProcess && !mouthProcess.killed) {
    const jsonCommand = JSON.stringify(clampedValues) + "\n";
    mouthProcess.stdin.write(jsonCommand);
  } else if (component === 'eyes' && eyesProcess && !eyesProcess.killed) {
    const jsonCommand = JSON.stringify({ angles: clampedValues }) + "\n";
    eyesProcess.stdin.write(jsonCommand);
  } else {
    logger.info(`[Servo Hardware Fallback] Daemon offline. Bypassed command: ${component} -> ${JSON.stringify(clampedValues)}`);
  }

  return {
    success: true,
    component,
    values: clampedValues
  };
};

// Viseme Mapping to Servo mouth coordinates
const VISEME_POSES = {
  8: { // Closed (M, P, B)
    lips: { upperLipLeft: 90, upperLipRight: 90, lowerLipLeft: 90, lowerLipRight: 90, lipCornerLeft: 90, lipCornerRight: 90 },
    mouth: { jawOpenClose: 90 }
  },
  2: { // Wide Open (A)
    lips: { upperLipLeft: 130, upperLipRight: 130, lowerLipLeft: 50, lowerLipRight: 50, lipCornerLeft: 90, lipCornerRight: 90 },
    mouth: { jawOpenClose: 145 }
  },
  3: { // O-shape (O)
    lips: { upperLipLeft: 110, upperLipRight: 110, lowerLipLeft: 70, lowerLipRight: 70, lipCornerLeft: 70, lipCornerRight: 70 },
    mouth: { jawOpenClose: 125 }
  },
  4: { // Smile (E)
    lips: { upperLipLeft: 100, upperLipRight: 100, lowerLipLeft: 80, lowerLipRight: 80, lipCornerLeft: 120, lipCornerRight: 120 },
    mouth: { jawOpenClose: 110 }
  },
  5: { // Narrow (I)
    lips: { upperLipLeft: 95, upperLipRight: 95, lowerLipLeft: 85, lowerLipRight: 85, lipCornerLeft: 90, lipCornerRight: 90 },
    mouth: { jawOpenClose: 110 }
  },
  6: { // "U"
    lips: { upperLipLeft: 115, upperLipRight: 115, lowerLipLeft: 65, lowerLipRight: 65, lipCornerLeft: 80, lipCornerRight: 80 },
    mouth: { jawOpenClose: 130 }
  },
  7: { // "F/V" bite lower lip
    lips: { upperLipLeft: 90, upperLipRight: 90, lowerLipLeft: 110, lowerLipRight: 110, lipCornerLeft: 90, lipCornerRight: 90 },
    mouth: { jawOpenClose: 95 }
  },
  9: { // "T/D/N" teeth touch
    lips: { upperLipLeft: 100, upperLipRight: 100, lowerLipLeft: 80, lowerLipRight: 80, lipCornerLeft: 90, lipCornerRight: 90 },
    mouth: { jawOpenClose: 100 }
  }
};

const speakText = async (text) => {
  return new Promise((resolve, reject) => {
    const pollyPath = path.join(__dirname, '../hardware/polly_speech.py');
    logger.info(`[Polly Speech] Synthesizing speech for: "${text}"`);

    const child = spawn('python3', [pollyPath, '--text', text]);
    let outputData = '';
    let errorData = '';

    child.stdout.on('data', (data) => {
      outputData += data.toString();
    });

    child.stderr.on('data', (data) => {
      errorData += data.toString();
    });

    child.on('close', (code) => {
      if (code !== 0) {
        logger.error(`Polly speech process failed with code ${code}. Error: ${errorData}`);
        return reject(new Error(errorData || `Polly process failed with exit code ${code}`));
      }

      try {
        // stdout output yields the viseme timeline JSON string
        const visemes = JSON.parse(outputData.trim());
        logger.info(`[Polly Speech] Synthesized ${visemes.length} visemes. Animating servos...`);

        // Schedule viseme movements
        visemes.forEach((event) => {
          setTimeout(() => {
            const pose = VISEME_POSES[event.id] || VISEME_POSES[8];
            if (pose.lips) controlServos("lips", pose.lips);
            if (pose.mouth) controlServos("mouth", pose.mouth);
          }, event.time);
        });

        // Set mouth back to closed at the end of speech (add a buffer sleep)
        const lastEventTime = visemes.length > 0 ? visemes[visemes.length - 1].time : 0;
        setTimeout(() => {
          controlServos("lips", VISEME_POSES[8].lips);
          controlServos("mouth", VISEME_POSES[8].mouth);
        }, lastEventTime + 300);

        resolve({
          success: true,
          message: 'Speech synthesized and viseme sequence played.',
          visemes
        });
      } catch (err) {
        logger.error('Failed to parse viseme timeline from stdout.', err);
        reject(err);
      }
    });
  });
};

module.exports = {
  getCalibration,
  saveCalibration,
  controlServos,
  speakText
};
