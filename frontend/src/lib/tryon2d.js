// On-device virtual fitting room (free, private: photos never leave the browser).
// Uses Google MediaPipe (Apache-2.0): Pose Landmarker finds shoulders/hips in both photos, and the
// Selfie Multiclass segmenter cuts the garment ("clothes" class) out of the product photo. The garment
// is then mapped onto the shopper with an affine transform anchored on shoulders and hips.
import { FilesetResolver, PoseLandmarker, ImageSegmenter } from "@mediapipe/tasks-vision";

const WASM = "/mediapipe/wasm";
const POSE_MODEL = "/mediapipe/models/pose_landmarker_lite.task";
const SEG_MODEL = "/mediapipe/models/selfie_multiclass_256x256.tflite";
const CLOTHES = 4;     // selfie_multiclass: 0 background, 1 hair, 2 body-skin, 3 face-skin, 4 clothes, 5 others
const ACCESSORY = 5;   // dupattas/scarves often land here
const MAX_SIDE = 1024;

let modelsPromise = null;

export function loadFittingRoom() {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM);
      const [pose, segmenter] = await Promise.all([
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: POSE_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          numPoses: 1
        }),
        ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: SEG_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          outputCategoryMask: true,
          outputConfidenceMasks: false
        })
      ]);
      return { pose, segmenter };
    })().catch((e) => {
      modelsPromise = null; // allow a retry
      throw e;
    });
  }
  return modelsPromise;
}

export const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("image"));
  img.src = src;
});

// Draw an image onto a canvas no bigger than MAX_SIDE (faster, and enough detail)
function toCanvas(img) {
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const c = document.createElement("canvas");
  c.width = Math.round((img.naturalWidth || img.width) * scale);
  c.height = Math.round((img.naturalHeight || img.height) * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Shoulders and hips in pixels, or null when no clear front-facing person is found
function bodyPoints(pose, canvas) {
  const result = pose.detect(canvas);
  const lm = result.landmarks?.[0];
  if (!lm) return null;
  const P = (i) => ({ x: lm[i].x * canvas.width, y: lm[i].y * canvas.height, v: lm[i].visibility ?? 1 });
  const ls = P(11), rs = P(12), lh = P(23), rh = P(24);
  if (Math.min(ls.v, rs.v) < 0.4) return null;
  const shoulderWidth = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  if (shoulderWidth < canvas.width * 0.08) return null; // person too small or side-on
  const hipMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  return { ls, rs, hipMid, shoulderWidth };
}

// Cut the clothes out of the product photo as a transparent canvas
function cutGarment(segmenter, canvas) {
  let mask = null;
  segmenter.segment(canvas, (result) => {
    const m = result.categoryMask;
    mask = { data: m.getAsUint8Array().slice(), width: m.width, height: m.height };
  });
  if (!mask) throw new Error("segment");

  const alpha = document.createElement("canvas");
  alpha.width = mask.width;
  alpha.height = mask.height;
  const actx = alpha.getContext("2d");
  const aimg = actx.createImageData(mask.width, mask.height);
  let clothesPixels = 0;
  for (let i = 0; i < mask.data.length; i++) {
    const keep = mask.data[i] === CLOTHES || mask.data[i] === ACCESSORY;
    if (keep) clothesPixels++;
    aimg.data[i * 4 + 3] = keep ? 255 : 0;
  }
  actx.putImageData(aimg, 0, 0);
  if (clothesPixels < mask.data.length * 0.02) throw new Error("no-garment");

  // Garment colours + softened mask edge
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const octx = out.getContext("2d");
  octx.filter = "blur(1.2px)";
  octx.drawImage(alpha, 0, 0, out.width, out.height);
  octx.filter = "none";
  octx.globalCompositeOperation = "source-in";
  octx.drawImage(canvas, 0, 0);
  octx.globalCompositeOperation = "source-over";
  return out;
}

// Affine transform [a, b, c, d, e, f] (canvas setTransform order) mapping 3 source points onto 3 destinations
function affine(src, dst) {
  const [p1, p2, p3] = src;
  const [q1, q2, q3] = dst;
  const det = p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y);
  if (Math.abs(det) < 1e-6) return null;
  const solve = (v1, v2, v3) => [
    (v1 * (p2.y - p3.y) + v2 * (p3.y - p1.y) + v3 * (p1.y - p2.y)) / det,
    (v1 * (p3.x - p2.x) + v2 * (p1.x - p3.x) + v3 * (p2.x - p1.x)) / det,
    (v1 * (p2.x * p3.y - p3.x * p2.y) + v2 * (p3.x * p1.y - p1.x * p3.y) + v3 * (p1.x * p2.y - p2.x * p1.y)) / det
  ];
  const [a, c, e] = solve(q1.x, q2.x, q3.x);
  const [b, d, f] = solve(q1.y, q2.y, q3.y);
  return [a, b, c, d, e, f];
}

export class FittingError extends Error {}

// Prepare a fitting: returns a render(adjust) function so the shopper can fine-tune without re-running the models
export async function prepareFitting(personSrc, garmentSrc) {
  const { pose, segmenter } = await loadFittingRoom();
  const [personImg, garmentImg] = await Promise.all([loadImage(personSrc), loadImage(garmentSrc)]);
  const person = toCanvas(personImg);
  const garmentPhoto = toCanvas(garmentImg);

  const you = bodyPoints(pose, person);
  if (!you) throw new FittingError("We couldn't see your shoulders clearly. Please use a photo facing the camera, waist-up or full body, with your arms slightly away from your body.");
  const model = bodyPoints(pose, garmentPhoto);
  if (!model) throw new FittingError("This item's photo doesn't show the garment on a person, so it can't be tried on yet.");

  let garment;
  try {
    garment = cutGarment(segmenter, garmentPhoto);
  } catch (e) {
    throw new FittingError("We couldn't separate the garment in this item's photo, so it can't be tried on yet.");
  }

  const matrix = affine([model.ls, model.rs, model.hipMid], [you.ls, you.rs, you.hipMid]);
  if (!matrix) throw new FittingError("Please try a photo where you're standing straight and facing the camera.");

  const out = document.createElement("canvas");
  out.width = person.width;
  out.height = person.height;
  const anchor = { x: (you.ls.x + you.rs.x) / 2, y: (you.ls.y + you.rs.y) / 2 };

  // adjust: { scale: 0.85..1.15, shiftY: -0.15..0.15 (fraction of shoulder width) }
  const render = ({ scale = 1, shiftY = 0 } = {}) => {
    const ctx = out.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(person, 0, 0);
    // fine-tune around the shoulder line, then apply the body-fit transform
    ctx.translate(anchor.x, anchor.y + shiftY * you.shoulderWidth);
    ctx.scale(scale, scale);
    ctx.translate(-anchor.x, -anchor.y);
    ctx.transform(...matrix);
    // soft contact shadow so the garment sits on the body rather than floating
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 6;
    ctx.drawImage(garment, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowBlur = 0;
    return out.toDataURL("image/jpeg", 0.92);
  };

  return { render, before: person.toDataURL("image/jpeg", 0.9) };
}
