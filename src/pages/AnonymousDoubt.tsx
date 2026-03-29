import React, { useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { getErrorMessage } from '@/lib/errors';
import { uploadImage, validateImageFile } from '@/lib/imageUpload';

const AnonymousDoubt = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { profile } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    subject: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      toast({
        title: t('common.error'),
        description: validation.error,
        variant: 'destructive',
      });
      e.target.value = '';
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (!profile) {
      toast({
        title: t('common.error'),
        description: 'Please sign in to post a doubt',
        variant: 'destructive',
      });
      navigate('/login');
      setIsLoading(false);
      return;
    }

    const question = [formData.title.trim(), formData.description.trim()].filter(Boolean).join('\n\n');

    try {
      let uploadedImage: { url: string; filename: string } | null = null;
      if (imageFile) {
        uploadedImage = await uploadImage(imageFile, 'doubts');
      }

      const { error } = await supabase
        .from('doubts')
        .insert([
          {
            question,
            subject: formData.subject,
            is_anonymous: true,
            posted_by: profile.id,
            image_url: uploadedImage?.url ?? null,
            image_filename: uploadedImage?.filename ?? null,
          },
        ]);

      if (error) throw error;

      toast({
        title: t('common.success'),
        description: 'Your anonymous doubt has been posted successfully!',
      });

      setImageFile(null);
      setImagePreview(null);
      navigate('/doubts');
    } catch (error: unknown) {
      toast({
        title: t('common.error'),
        description: getErrorMessage(error, 'Failed to post anonymous doubt'),
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>{t('doubts.anonymous')}</CardTitle>
            <CardDescription>
              Post your doubt anonymously without revealing your identity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm font-medium">{t('doubts.subject')}</label>
                <Input
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="Enter subject"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium">Title</label>
                <Input
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="Enter your doubt title"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium">{t('doubts.description')}</label>
                <Textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Describe your doubt in detail"
                  className="min-h-32"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium">Doubt Image (Optional)</label>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleImageChange}
                  disabled={isLoading}
                />
                <p className="mt-1 text-xs text-muted-foreground">Allowed size: 50KB to 5MB</p>
                {imagePreview && (
                  <div className="mt-3 space-y-2">
                    <img src={imagePreview} alt="Doubt preview" className="max-h-64 rounded-md border border-border/60" />
                    <Button type="button" variant="outline" size="sm" onClick={handleRemoveImage}>
                      Remove image
                    </Button>
                  </div>
                )}
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md text-sm">
                <p className="text-sm text-muted-foreground">
                  💡 Your question will be posted anonymously. No one will see your identity.
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1"
                >
                  {isLoading ? t('common.loading') : t('common.submit')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/doubts')}
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AnonymousDoubt;
