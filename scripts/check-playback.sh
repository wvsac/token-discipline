#!/bin/sh
# Silent smoke test for the actual host's default audio device.
set -eu
cd "$(dirname "$0")/.."
export LC_ALL=C
case "$(uname -s)" in
  Darwin)
    /usr/bin/afplay -v 0 assets/yelp.wav
    echo "afplay accepted a silent WAV."
    ;;
  Linux)
    if [ -x /usr/bin/pw-play ] && /usr/bin/pw-play --volume=0 assets/yelp.wav; then
      echo "PipeWire accepted a silent WAV."
    elif [ -x /usr/bin/paplay ] && /usr/bin/paplay --volume=0 --latency-msec=40 assets/yelp.wav; then
      echo "PulseAudio accepted a silent WAV."
    else
      echo "Check the desktop audio session and install pipewire-bin or pulseaudio-utils." >&2
      exit 1
    fi
    ;;
  *)
    echo "Run on macOS or Linux." >&2
    exit 1
    ;;
esac
