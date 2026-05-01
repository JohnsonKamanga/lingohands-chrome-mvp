let audioContext = null;
let workletNode = null;
let captureTargetTabId = null;

function forwardLog(msg, isError = false) {
  console[isError ? "error" : "log"](msg);
  if (captureTargetTabId) {
    chrome.tabs
      .sendMessage(captureTargetTabId, { type: "DEBUG_LOG", msg, isError })
      .catch(() => {});
  }
}

chrome.runtime.onMessage.addListener(async (message) => {
  if (message.type === "START_OFFSCREEN_CAPTURE") {
    const { streamId, tabId } = message;
    captureTargetTabId = tabId;

    forwardLog("Offscreen: Initiating tab capture stream consumption.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId,
          },
        },
      });

      audioContext = new AudioContext({ sampleRate: 16000 });
      forwardLog(
        "Offscreen: AudioContext created. State: " + audioContext.state,
      );
      if (audioContext.state === "suspended") {
        await audioContext.resume();
        forwardLog(
          "Offscreen: AudioContext resumed. Now: " + audioContext.state,
        );
      }

      const workletCode = `
                class LHAudioProcessor extends AudioWorkletProcessor {
                    constructor() {
                        super();
                        this.bufferSize = 4096;
                        this.outputBuffer = new Float32Array(this.bufferSize);
                        this.bufferIndex = 0;
                    }
                    process(inputs) {
                        const input = inputs[0];
                        if (!input || !input[0]) return true;
                        const channel = input[0];
                        for (let i = 0; i < channel.length; i++) {
                            this.outputBuffer[this.bufferIndex++] = channel[i];
                            if (this.bufferIndex >= this.bufferSize) {
                                this.port.postMessage({
                                    type: 'AUDIO_CHUNK',
                                    samples: new Float32Array(this.outputBuffer),
                                    timestamp: currentTime * 1000
                                });
                                this.bufferIndex = 0;
                            }
                        }
                        return true;
                    }
                }
                registerProcessor('lh-audio-processor', LHAudioProcessor);
            `;

      const blob = new Blob([workletCode], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      await audioContext.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);

      workletNode = new AudioWorkletNode(audioContext, "lh-audio-processor", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
      });

      workletNode.port.onmessage = (event) => {
        if (event.data.type === "AUDIO_CHUNK" && captureTargetTabId) {
          // Send an array to gracefully traverse the Chrome Serialization pipeline to Content Script
          const samplesArray = Array.from(event.data.samples);
          chrome.tabs
            .sendMessage(captureTargetTabId, {
              type: "OFFSCREEN_PCM_CHUNK",
              samples: samplesArray,
              timestamp: event.data.timestamp,
            })
            .then(() => {
              // console.log("Offscreen: PCM chunk sent successfully");
            })
            .catch((err) => {
              forwardLog(
                "Offscreen: Failed to send PCM chunk: " + err.message,
                true,
              );
            });
        }
      };

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(workletNode);
      // TabCapture completely mutes the original tab!
      // We MUST connect to destination so the user can still hear the meeting!
      workletNode.connect(audioContext.destination);

      forwardLog(
        "Offscreen Secure Capture Pipeline Running and streaming PCM chunks",
      );
    } catch (e) {
      forwardLog("Offscreen capture failed: " + e.message, true);
    }
  }
});
