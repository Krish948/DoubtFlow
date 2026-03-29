import { supabase } from '@/integrations/supabase/client';

/**
 * Image upload configuration
 */
export const IMAGE_UPLOAD_CONFIG = {
  MIN_SIZE: 50 * 1024, // 50KB
  MAX_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  BUCKET_NAME: 'doubt-images', // Supabase storage bucket
} as const;

/**
 * Validate image file before upload
 */
export const validateImageFile = (file: File): { valid: boolean; error?: string } => {
  // Check file size
  if (file.size < IMAGE_UPLOAD_CONFIG.MIN_SIZE) {
    return {
      valid: false,
      error: `Image size must be at least ${IMAGE_UPLOAD_CONFIG.MIN_SIZE / 1024}KB`,
    };
  }

  if (file.size > IMAGE_UPLOAD_CONFIG.MAX_SIZE) {
    return {
      valid: false,
      error: `Image size must not exceed ${IMAGE_UPLOAD_CONFIG.MAX_SIZE / 1024 / 1024}MB`,
    };
  }

  // Check file type
  if (!IMAGE_UPLOAD_CONFIG.ALLOWED_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, GIF, and WebP images are allowed',
    };
  }

  return { valid: true };
};

/**
 * Upload image to Supabase storage
 */
export const uploadImage = async (file: File, folder: string = 'doubts'): Promise<{ url: string; filename: string; size: number }> => {
  // Validate file
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Generate unique filename
  const timestamp = new Date().getTime();
  const randomId = Math.random().toString(36).substring(7);
  const filename = `${folder}/${timestamp}_${randomId}_${file.name}`;

  // Upload to Supabase storage
  const { data, error } = await supabase.storage
    .from(IMAGE_UPLOAD_CONFIG.BUCKET_NAME)
    .upload(filename, file);

  if (error) {
    const message = (error.message || '').toLowerCase();
    if (message.includes('row-level security')) {
      throw new Error('Image upload blocked by storage policy. Please apply latest Supabase migrations for doubt-images bucket.');
    }
    throw error;
  }
  if (!data) throw new Error('Upload failed');

  // Get public URL
  const { data: publicUrlData } = supabase.storage
    .from(IMAGE_UPLOAD_CONFIG.BUCKET_NAME)
    .getPublicUrl(filename);

  return {
    url: publicUrlData.publicUrl,
    filename: file.name,
    size: file.size,
  };
};

/**
 * Delete image from storage
 */
export const deleteImage = async (filePath: string) => {
  const { error } = await supabase.storage
    .from(IMAGE_UPLOAD_CONFIG.BUCKET_NAME)
    .remove([filePath]);

  if (error) throw error;
};

/**
 * Generate image preview URL
 */
export const getImagePreviewUrl = (url: string): string => {
  return url; // Direct URL from Supabase
};

/**
 * Compress image before upload (optional)
 */
export const compressImage = async (
  file: File,
  quality: number = 0.8
): Promise<File> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Resize if too large
        const maxDimension = 2000;
        if (width > height && width > maxDimension) {
          height = (height * maxDimension) / width;
          width = maxDimension;
        } else if (height > maxDimension) {
          width = (width * maxDimension) / height;
          height = maxDimension;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            const compressedFile = new File(
              [blob as Blob],
              file.name,
              { type: 'image/jpeg' }
            );
            resolve(compressedFile);
          },
          'image/jpeg',
          quality
        );
      };
    };
  });
};

/**
 * Update doubt image
 */
export const updateDoubtImage = async (
  doubtId: string,
  imageUrl: string,
  imageFilename: string
) => {
  const { data, error } = await supabase
    .from('doubts')
    .update({
      image_url: imageUrl,
      image_filename: imageFilename,
    })
    .eq('id', doubtId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Update answer image
 */
export const updateAnswerImage = async (
  answerId: string,
  imageUrl: string,
  imageFilename: string
) => {
  const { data, error } = await supabase
    .from('answers')
    .update({
      image_url: imageUrl,
      image_filename: imageFilename,
    })
    .eq('id', answerId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Remove image from doubt
 */
export const removeDoubtImage = async (doubtId: string, imageFilename: string) => {
  await deleteImage(imageFilename);

  const { data, error } = await supabase
    .from('doubts')
    .update({
      image_url: null,
      image_filename: null,
    })
    .eq('id', doubtId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

/**
 * Remove image from answer
 */
export const removeAnswerImage = async (answerId: string, imageFilename: string) => {
  await deleteImage(imageFilename);

  const { data, error } = await supabase
    .from('answers')
    .update({
      image_url: null,
      image_filename: null,
    })
    .eq('id', answerId)
    .select()
    .single();

  if (error) throw error;
  return data;
};
