// Base44 Integrations - COMMENTED OUT (Base44-specific features)
// These integrations were specific to Base44 platform and are not available in the new backend

// export const Core = base44.integrations.Core;
// export const InvokeLLM = base44.integrations.Core.InvokeLLM;
// export const SendEmail = base44.integrations.Core.SendEmail;
// export const UploadFile = base44.integrations.Core.UploadFile;
// export const GenerateImage = base44.integrations.Core.GenerateImage;
// export const ExtractDataFromUploadedFile = base44.integrations.Core.ExtractDataFromUploadedFile;
// export const CreateFileSignedUrl = base44.integrations.Core.CreateFileSignedUrl;
// export const UploadPrivateFile = base44.integrations.Core.UploadPrivateFile;

// Placeholder implementations using new backend API where possible
import * as api from './apiClient';

export const UploadFile = async (fileOrObject) => {
  try {
    // Handle both { file } object and direct file parameter
    const file = fileOrObject?.file || fileOrObject;
    if (!file) {
      throw new Error('No file provided');
    }
    const result = await api.upload.single(file);
    return { url: result.url, filename: result.filename, file_url: result.url };
  } catch (error) {
    console.error('File upload error:', error);
    throw error;
  }
};

// Placeholder implementations (return errors or empty results)
export const InvokeLLM = async () => {
  console.warn('LLM invocation is a Base44-specific feature and is not available');
  throw new Error('LLM invocation not available in new backend');
};

export const SendEmail = async () => {
  console.warn('Email sending is a Base44-specific feature and is not available');
  throw new Error('Email sending not available in new backend');
};

export const GenerateImage = async () => {
  console.warn('Image generation is a Base44-specific feature and is not available');
  throw new Error('Image generation not available in new backend');
};

export const ExtractDataFromUploadedFile = async () => {
  console.warn('Data extraction is a Base44-specific feature and is not available');
  throw new Error('Data extraction not available in new backend');
};

export const CreateFileSignedUrl = async () => {
  console.warn('Signed URL creation is a Base44-specific feature and is not available');
  throw new Error('Signed URL creation not available in new backend');
};

export const UploadPrivateFile = async () => {
  console.warn('Private file upload is a Base44-specific feature and is not available');
  throw new Error('Private file upload not available in new backend');
};
