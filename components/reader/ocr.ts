import { withBasePath } from "@/lib/utils";

export async function recognize(
  src: string,
  rotation: number,
  progress: (status: string) => void,
  signal: AbortSignal
) {
  const { createWorker, OEM } = await import("tesseract.js");
  const root = new URL(withBasePath("/reader-assets/ocr/"), location.origin)
    .href;
  const worker = await createWorker(["chi_sim", "eng"], OEM.LSTM_ONLY, {
    workerPath: root + "worker.min.js",
    corePath: root + "tesseract-core-lstm.wasm.js",
    langPath: root,
    logger: ({ progress: p, status }) => {
      if (status === "recognizing text")
        progress("识别中 " + Math.round(p * 100) + "%");
    }
  });
  const cancel = () => {
    void worker.terminate();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    const flip = rotation % 180 !== 0;
    canvas.width = flip ? image.height : image.width;
    canvas.height = flip ? image.width : image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(image, -image.width / 2, -image.height / 2);
    return (await worker.recognize(canvas)).data.text.trim();
  } finally {
    signal.removeEventListener("abort", cancel);
    await worker.terminate();
  }
}
