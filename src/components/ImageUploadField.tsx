import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Image as ImageIcon, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { validateImageFile, IMAGE_UPLOAD_CONFIG } from '@/lib/imageUpload';
import { cn } from '@/lib/utils';

interface ImageUploadFieldProps {
  onImageSelected: (url: string, filename: string, size: number) => Promise<void>;
  currentImageUrl?: string;
  currentImageFilename?: string;
  onRemove?: () => Promise<void>;
  disabled?: boolean;
}

export const ImageUploadField = ({
  onImageSelected,
  currentImageUrl,
  currentImageFilename,
  onRemove,
  disabled,
}: ImageUploadFieldProps) => {
  const [preview, setPreview] = useState<string | null>(currentImageUrl || null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate
    const validation = validateImageFile(file);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onload = (event) => {
      setPreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Call parent handler
    setUploading(true);
    try {
      await onImageSelected(file.name, currentImageFilename || file.name, file.size);
      toast.success('Image selected');
    } catch (error) {
      toast.error('Failed to process image');
      setPreview(null);
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await onRemove?.();
      setPreview(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.success('Image removed');
    } catch (error) {
      toast.error('Failed to remove image');
      console.error(error);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium">Image (Optional)</label>
      <p className="text-xs text-gray-600">
        Size: 50KB - {IMAGE_UPLOAD_CONFIG.MAX_SIZE / 1024 / 1024}MB - JPG, PNG, GIF, WebP
      </p>

      {preview ? (
        <div className="relative inline-block">
          <img src={preview} alt="Preview" className="max-w-xs rounded-lg border" />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleRemove}
            disabled={removing}
            className="absolute top-2 right-2"
          >
            {removing ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <Trash2 size={16} />
            )}
          </Button>
        </div>
      ) : (
        <div className="border-2 border-dashed rounded-lg p-6">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading || disabled}
            className="hidden"
            ref={fileInputRef}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || disabled}
            className={cn(
              'w-full flex flex-col items-center justify-center gap-2 py-4',
              uploading || disabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-80'
            )}
          >
            {uploading ? (
              <Loader2 className="animate-spin text-blue-600" size={24} />
            ) : (
              <ImageIcon size={24} className="text-gray-400" />
            )}
            <span className="text-sm font-medium text-gray-700">
              {uploading ? 'Processing...' : 'Click to upload image'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default ImageUploadField;
