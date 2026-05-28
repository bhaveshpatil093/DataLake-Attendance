import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { loadTensorflowModel } from 'react-native-fast-tflite';
import { Platform } from 'react-native';

const EXPECTED_HASH = '844c3e6132896b361921b97032b53b4faea7bf26ddf98746634ed809fb2c7f7c';
let cachedModel = null;

class ModelTamperingError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ModelTamperingError';
  }
}

/**
 * Utility to load a TensorFlow Lite model from the app bundle using Expo FileSystem.
 * Caches the initialized interpreter in memory to avoid redundant loads.
 * 
 * NOTE: We are using react-native-fast-tflite because it's built on Nitro Modules,
 * meaning it provides zero-copy ArrayBuffers and significantly outperforms the older
 * JSI-based implementations for VisionCamera integrations.
 *
 * @returns {Promise<any>} The initialized TensorFlow Lite model instance.
 */
export async function getFaceModel() {
  if (cachedModel) {
    return cachedModel;
  }

  try {
    // 1. Resolve the static asset from the bundle.
    // The dummy file exists to satisfy the bundler, but in production, 
    // it should be replaced with a real TensorFlow Lite model.
    const asset = Asset.fromModule(require('../../assets/face_recognition.tflite'));
    
    // 2. Download/resolve to the local file system
    await asset.downloadAsync();

    const localUri = asset.localUri || asset.uri;
    
    // 3. Ensure the file actually exists and hasn't been corrupted
    const fileInfo = await FileSystem.getInfoAsync(localUri);
    if (!fileInfo.exists) {
      throw new Error(`Model file missing from filesystem at ${localUri}`);
    }

    // 4. Verify Model Integrity using SHA-256 on the Base64 representation
    const base64Content = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
    const computedHash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      base64Content
    );
    
    if (computedHash !== EXPECTED_HASH) {
      console.error(`[SECURITY] Model Hash Mismatch! Expected: ${EXPECTED_HASH}, Got: ${computedHash}`);
      throw new ModelTamperingError('The TFLite model file has been altered or tampered with. Integrity check failed.');
    }

    // 5. Configure native delegates for GPU acceleration
    const delegates = Platform.OS === 'ios' ? ['core-ml'] : ['nnapi'];

    // 6. Initialize the Fast TFLite interpreter
    cachedModel = await loadTensorflowModel({ url: localUri }, delegates);
    
    return cachedModel;
  } catch (error) {
    console.error('[TFLite] Initialization Error:', error);
    throw new Error(
      `Failed to initialize the TensorFlow Lite interpreter. \n` +
      `Ensure you have provided a valid 'face_recognition.tflite' model file. \n` +
      `Technical Details: ${error.message}`
    );
  }
}

/**
 * Runs inference on the loaded face recognition model.
 * 
 * @param {ArrayBuffer} inputBuffer - The raw image data matched to the tensor shape.
 * @returns {Promise<ArrayBuffer[]>} The inference output tensors.
 */
export async function runFaceInference(inputBuffer) {
  const model = await getFaceModel();
  
  if (!model) {
    throw new Error('Face recognition model is not loaded.');
  }

  try {
    // Execute inference synchronously within the background thread (if using VisionCamera) 
    // or async if called from JS.
    const outputData = await model.run([inputBuffer]);
    return outputData;
  } catch (error) {
    console.error('[TFLite] Inference Error:', error);
    throw new Error(`Inference failed during execution: ${error.message}`);
  }
}
