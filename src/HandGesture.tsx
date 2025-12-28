import { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver, Landmark } from "@mediapipe/tasks-vision";
import { drawConnectors, drawLandmarks } from "@mediapipe/drawing_utils";
import { HAND_CONNECTIONS } from "@mediapipe/hands";

// Particle class for the light effects
class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 2;
    this.vy = (Math.random() - 0.5) * 2;
    this.life = 50;
    this.color = color;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 1;
  }

  draw(context: CanvasRenderingContext2D) {
    context.fillStyle = this.color;
    context.globalAlpha = this.life / 50;
    context.beginPath();
    context.arc(this.x, this.y, 2, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1.0;
  }
}


const HandGesture = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [gesture, setGesture] = useState<string>("Initializing...");

  useEffect(() => {
    const createHandLandmarker = async () => {
      setGesture("Loading models...");
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm"
      );
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
      });
      handLandmarkerRef.current = landmarker;
      setGesture("Starting webcam...");
      startWebcam();
    };

    const startWebcam = () => {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ video: { width: 1280, height: 720, facingMode: "user" } })
          .then((stream) => {
            if (videoRef.current) {
              videoRef.current.srcObject = stream;
              videoRef.current.addEventListener("loadeddata", predictWebcam);
            }
          })
          .catch(() => {
            setGesture("Please enable camera access.");
          });
      }
    };

    const predictWebcam = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const handLandmarker = handLandmarkerRef.current;

      if (!video || !canvas || !handLandmarker) return;
      const context = canvas.getContext("2d");
      if (!context) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      let lastVideoTime = -1;
      const predict = () => {
        if (video.paused || video.ended) return requestAnimationFrame(predict);

        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const results = handLandmarker.detectForVideo(video, Date.now());

          context.save();
          context.clearRect(0, 0, canvas.width, canvas.height);
          
          // Update and draw particles
          particlesRef.current = particlesRef.current.filter(p => p.life > 0);
          particlesRef.current.forEach(p => {
            p.update();
            p.draw(context);
          });

          if (results.landmarks && results.landmarks.length > 0) {
            for (const landmarks of results.landmarks) {
              const gestureRecognized = getGesture(landmarks);
              setGesture(gestureRecognized.name);

              let gestureColor = "#FFFFFF";
              switch (gestureRecognized.name) {
                case "Open Hand": gestureColor = "#00FFFF"; break;
                case "Fist": gestureColor = "#FF00FF"; break;
                case "Pointing": gestureColor = "#FFFF00"; break;
                case "Victory": gestureColor = "#00FF00"; break;
                case "Thumbs Up": gestureColor = "#0000FF"; break;
              }

              // Draw bounding box
              let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
              landmarks.forEach(lm => {
                minX = Math.min(minX, lm.x);
                minY = Math.min(minY, lm.y);
                maxX = Math.max(maxX, lm.x);
                maxY = Math.max(maxY, lm.y);
              });

              const width = (maxX - minX) * canvas.width;
              const height = (maxY - minY) * canvas.height;
              const centerX = ((minX + maxX) / 2) * canvas.width;
              const centerY = ((minY + maxY) / 2) * canvas.height;
              const size = Math.max(width, height) + 40; // Add padding
              
              context.strokeStyle = gestureColor;
              context.lineWidth = 2;
              context.shadowBlur = 10;
              context.shadowColor = gestureColor;
              context.strokeRect(centerX - size / 2, centerY - size / 2, size, size);

              context.shadowBlur = 15;
              context.shadowColor = gestureColor;
              drawConnectors(context, landmarks, HAND_CONNECTIONS, { color: gestureColor, lineWidth: 4 });
              drawLandmarks(context, landmarks, { color: "#FFFFFF", fillColor: gestureColor, lineWidth: 2, radius: 6 });
              
              // Draw lines from fingertips to the palm
              const fingertips = [landmarks[4], landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
              const palmBase = landmarks[0]; // Wrist landmark
              
              context.beginPath();
              fingertips.forEach(tip => {
                context.moveTo(tip.x * canvas.width, tip.y * canvas.height);
                context.lineTo(palmBase.x * canvas.width, palmBase.y * canvas.height);
              });
              context.strokeStyle = gestureColor;
              context.lineWidth = 1;
              context.stroke();

              context.shadowBlur = 0;
              
              // Create new particles at fingertips
              fingertips.forEach(tip => {
                  for (let i = 0; i < 2; i++) { // Create more particles
                      particlesRef.current.push(new Particle(tip.x * canvas.width, tip.y * canvas.height, gestureColor));
                  }
              });
            }
          } else {
            setGesture("No hand detected.");
            // Add feedback text on canvas when no hand is detected
            context.save();
            context.scale(-1, 1); // Flip context to draw text correctly
            context.font = "bold 24px Arial";
            context.fillStyle = "white";
            context.textAlign = "center";
            context.fillText("No hand detected. Place your hand in the frame.", -canvas.width / 2, canvas.height / 2);
            context.restore();
          }
          context.restore();
        }
        requestAnimationFrame(predict);
      };
      predict();
    };

    const getGesture = (landmarks: Landmark[]) => {
      const isFingerUp = (tip: Landmark, pip: Landmark) => tip.y < pip.y;
      const isThumbUp = (tip: Landmark, mcp: Landmark) => videoRef.current && (videoRef.current.style.transform === "scaleX(-1)" ? tip.x > mcp.x : tip.x < mcp.x);

      const fingersUp = [
        isFingerUp(landmarks[8], landmarks[6]),
        isFingerUp(landmarks[12], landmarks[10]),
        isFingerUp(landmarks[16], landmarks[14]),
        isFingerUp(landmarks[20], landmarks[18]),
      ];
      const thumbUp = isThumbUp(landmarks[4], landmarks[2]);
      const totalFingersUp = fingersUp.filter(Boolean).length;

      if (totalFingersUp === 4) return { name: "Open Hand" };
      if (totalFingersUp === 0 && !thumbUp) return { name: "Fist" };
      if (thumbUp && totalFingersUp === 0) return { name: "Thumbs Up" };
      if (totalFingersUp === 2 && fingersUp[0] && fingersUp[1]) return { name: "Victory" };
      if (totalFingersUp === 1 && fingersUp[0]) return { name: "Pointing" };

      return { name: "Tracking..." }; // Default if a hand is present but no specific gesture
    };

    createHandLandmarker();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div>
      <h1>Hand Gesture Recognition</h1>
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", background: "#000" }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          style={{
            position: "absolute",
            opacity: 0, // Make video invisible but keep it in layout
            transform: "scaleX(-1)",
          }}
        />
        <canvas
          ref={canvasRef}
          style={{
            transform: "scaleX(-1)",
            maxWidth: "100%",
            height: "auto",
          }}
        />
      </div>
      <h2>{gesture}</h2>
    </div>
  );
};

export default HandGesture;
