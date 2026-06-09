import sys
import os
import json
import boto3
import argparse
import platform

# Parse command line arguments
parser = argparse.ArgumentParser(description="AWS Polly Viseme Speech Synthesizer")
parser.add_argument("--text", type=str, required=True, help="Text to speak")
args = parser.parse_args()

# Create Polly client
# Uses default AWS credentials configured in the environment variables
polly = boto3.client('polly', region_name='ap-south-1')

# Polly viseme → numeric ID mapping
viseme_map = {
    "p": 8, "b": 8, "m": 8,
    "f": 7, "v": 7,
    "E": 4,
    "i": 5,
    "u": 6,
    "a": 2,
    "o": 3,
    "t": 9, "d": 9, "n": 9, "k": 9, "g": 9,
    "s": 9, "z": 9,
    "l": 17,
    "r": 13,
    "h": 1
}

def get_viseme_timestamps(text):
    try:
        response = polly.synthesize_speech(
            Text=text,
            OutputFormat='json',
            VoiceId='Joanna',
            SpeechMarkTypes=['viseme']
        )

        viseme_events = []
        stream = response['AudioStream'].read().decode('utf-8')

        for line in stream.split('\n'):
            if line.strip():
                data = json.loads(line)
                v = data['value']
                # Store the exact timestamp in milliseconds
                timestamp = int(data['time'])
                if v in viseme_map:
                    viseme_events.append({
                        "time": timestamp,
                        "viseme": v,
                        "id": viseme_map[v]
                    })
        return viseme_events
    except Exception as e:
        print(f"Error fetching visemes: {e}", file=sys.stderr, flush=True)
        return []

def generate_and_play_audio(text):
    try:
        response = polly.synthesize_speech(
            Text=text,
            OutputFormat='mp3',
            VoiceId='Joanna'
        )

        if "AudioStream" in response:
            filename = "speech.mp3"
            with open(filename, "wb") as f:
                f.write(response["AudioStream"].read())
            
            # Platform-specific play command
            system_os = platform.system()
            if system_os == "Darwin":  # macOS
                os.system(f"afplay {filename} &")
            elif system_os == "Windows":
                os.system(f"start {filename}")
            else:  # Linux (Raspberry Pi, etc.)
                # Try common Linux audio players
                os.system(f"mpg123 {filename} > /dev/null 2>&1 &")
    except Exception as e:
        print(f"Error generating audio: {e}", file=sys.stderr, flush=True)

def main():
    text_to_speak = args.text.strip()
    if not text_to_speak:
        print(json.dumps([]))
        return

    # 1. Fetch viseme events with timestamps
    visemes = get_viseme_timestamps(text_to_speak)
    
    # Write viseme JSON array to stdout so Node.js can parse it
    print(json.dumps(visemes), flush=True)

    # 2. Synthesize audio and trigger background playback
    generate_and_play_audio(text_to_speak)

if __name__ == "__main__":
    main()
