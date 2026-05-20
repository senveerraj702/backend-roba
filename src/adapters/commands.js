module.exports = {
  MOVEMENT: {
    MOVE: 'movement:move', // { x, y, speed }
    STOP: 'movement:stop',
    TURN: 'movement:turn', // { angle }
  },
  CAMERA: {
    PAN: 'camera:pan', // { angle }
    TILT: 'camera:tilt', // { angle }
    ZOOM: 'camera:zoom', // { level }
    CAPTURE: 'camera:capture'
  },
  SPEECH: {
    SPEAK: 'speech:speak', // { text, language }
    PLAY_AUDIO: 'speech:play_audio'
  }
};
