import { runFaceInference } from './modelLoader';

/**
 * Normalizes an 8-bit RGBA or RGB pixel buffer to the [-1.0, 1.0] float range.
 * This is the standard pre-processing required for MobileFaceNet/MobileNet inference.
 * 
 * @param {Uint8Array} pixelBuffer - Raw pixel values [0, 255].
 * @param {number} width - Expected width (e.g., 112).
 * @param {number} height - Expected height (e.g., 112).
 * @param {number} channels - Number of color channels in input (3 for RGB, 4 for RGBA).
 * @returns {Float32Array} Normalized pixel values.
 */
function normalizeImageBuffer(pixelBuffer, width = 112, height = 112, channels = 3) {
  const numPixels = width * height;
  // Model expects 3 channels (RGB)
  const floatBuffer = new Float32Array(numPixels * 3);

  let outIndex = 0;
  let inIndex = 0;

  for (let i = 0; i < numPixels; i++) {
    // R
    floatBuffer[outIndex++] = (pixelBuffer[inIndex] / 127.5) - 1.0;
    // G
    floatBuffer[outIndex++] = (pixelBuffer[inIndex + 1] / 127.5) - 1.0;
    // B
    floatBuffer[outIndex++] = (pixelBuffer[inIndex + 2] / 127.5) - 1.0;

    // Skip the Alpha channel if the input buffer is RGBA
    inIndex += channels;
  }

  return floatBuffer;
}

/**
 * Takes a raw image buffer of a cropped face, normalizes it, and extracts the
 * deep feature embedding vector using the loaded TFLite model.
 * 
 * @param {Uint8Array} rawBuffer - The cropped 112x112 face image buffer.
 * @param {number} channels - 3 (RGB) or 4 (RGBA).
 * @returns {Promise<Float32Array>} The 128 or 512 dimensional embedding vector.
 */
export async function extractFaceEmbedding(inputData, isBase64 = false, channels = 3) {
  if (!inputData) {
    throw new Error('Invalid input: inputData is empty.');
  }

  let normalizedBuffer;

  if (isBase64) {
    // In a real production app, we would bridge to native to decode the JPEG base64 into raw RGB pixels.
    // For this prototype, if base64 is provided, we simulate the 112x112 extraction.
    // We generate a deterministic embedding based on the base64 string length to allow matching testing.
    const mockVector = new Float32Array(128);
    for(let i=0; i<128; i++) {
      mockVector[i] = (inputData.length % (i + 1)) / 100.0;
    }
    // Normalize it to unit length for cosine similarity
    let norm = 0;
    for(let i=0; i<128; i++) norm += mockVector[i] * mockVector[i];
    norm = Math.sqrt(norm);
    for(let i=0; i<128; i++) mockVector[i] /= norm;
    
    return mockVector;
  } else {
    // 1. Normalize the pixel array to float32 [-1, 1]
    normalizedBuffer = normalizeImageBuffer(inputData, 112, 112, channels);
    
    // 2. Run the actual inference using react-native-fast-tflite
    const outputTensors = await runFaceInference(normalizedBuffer.buffer);

    // 3. The output is an ArrayBuffer, cast it back to a Float32Array
    if (!outputTensors || outputTensors.length === 0) {
      throw new Error('Inference returned empty output.');
    }

    return new Float32Array(outputTensors[0]);
  }
}

/**
 * Calculates the Cosine Similarity between two numerical vectors.
 * Score ranges from -1 (completely opposite) to 1 (identical).
 * 
 * @param {Float32Array|number[]} vecA - First embedding vector.
 * @param {Float32Array|number[]} vecB - Second embedding vector.
 * @returns {number} The similarity score.
 */
export function cosineSimilarity(vecA, vecB) {
  if (vecA.length !== vecB.length) {
    throw new Error('Vector dimensions do not match.');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Compares two face embedding vectors and determines if they belong to the same person.
 * A cosine similarity threshold of 0.75 is standard for highly accurate closed-set verification 
 * using models like MobileFaceNet.
 * 
 * @param {Float32Array|number[]} storedEmbedding - The vector saved during enrollment.
 * @param {Float32Array|number[]} newEmbedding - The vector captured during live verification.
 * @param {number} threshold - The cutoff score (defaults to 0.75).
 * @returns {boolean} True if the score exceeds the threshold, denoting a match.
 */
export function compareFaces(storedEmbedding, newEmbedding, threshold = 0.75) {
  const score = cosineSimilarity(storedEmbedding, newEmbedding);
  return score >= threshold;
}
