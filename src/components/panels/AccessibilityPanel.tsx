import React from 'react';
import { useAccessibility } from '@/contexts/AccessibilityContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { RotateCcw, Eye, Volume2, Type } from 'lucide-react';

export const AccessibilityPanel: React.FC = () => {
  const {
    fontScale,
    highContrast,
    reducedMotion,
    setFontScale,
    setHighContrast,
    setReducedMotion,
  } = useAccessibility();

  const handleFontScaleChange = (value: number[]) => {
    setFontScale(value[0]);
  };

  const resetAccessibility = () => {
    setFontScale(1);
    setHighContrast(false);
    setReducedMotion(false);
  };

  return (
    <div className="space-y-6">
      {/* Font Scaling Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Type className="h-5 w-5" />
            Font Scaling
          </CardTitle>
          <CardDescription>Adjust text size for better readability</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Slider
            value={[fontScale]}
            onValueChange={handleFontScaleChange}
            min={0.9}
            max={1.3}
            step={0.05}
            className="w-full"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>90% (Smaller)</span>
            <span>{Math.round(fontScale * 100)}%</span>
            <span>130% (Larger)</span>
          </div>
        </CardContent>
      </Card>

      {/* High Contrast Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Visual Enhancements
          </CardTitle>
          <CardDescription>Improve visibility and reduce strain</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="high-contrast"
              checked={highContrast}
              onCheckedChange={(checked) => setHighContrast(checked as boolean)}
            />
            <Label htmlFor="high-contrast" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">High Contrast Mode</div>
                <div className="text-sm text-muted-foreground">Increases color contrast for better visibility</div>
              </div>
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Motion Reduction Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="h-5 w-5" />
            Motion & Animation
          </CardTitle>
          <CardDescription>Control animated effects</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="reduce-motion"
              checked={reducedMotion}
              onCheckedChange={(checked) => setReducedMotion(checked as boolean)}
            />
            <Label htmlFor="reduce-motion" className="cursor-pointer font-normal">
              <div>
                <div className="font-medium">Reduce Animations</div>
                <div className="text-sm text-muted-foreground">Minimizes animations and transitions (respects prefers-reduced-motion)</div>
              </div>
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts Info */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-base">Keyboard Accessibility</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>
            <span className="font-medium">Tab:</span> Navigate through interactive elements
          </div>
          <div>
            <span className="font-medium">Enter/Space:</span> Activate buttons and controls
          </div>
          <div>
            <span className="font-medium">Escape:</span> Close dialogs and menus
          </div>
          <div>
            <span className="font-medium">Arrow Keys:</span> Navigate in menus and lists
          </div>
        </CardContent>
      </Card>

      {/* Reset Button */}
      <Button
        variant="outline"
        className="w-full"
        onClick={resetAccessibility}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Reset All Accessibility Settings
      </Button>
    </div>
  );
};
