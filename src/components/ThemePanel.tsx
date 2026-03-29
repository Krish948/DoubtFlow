import React from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { RotateCcw, Moon, Sun, Settings } from 'lucide-react';

export const ThemePanel: React.FC = () => {
  const {
    theme,
    setTheme,
    colorScheme,
    setColorScheme,
    fontSize,
    setFontSize,
    accentColor,
    setAccentColor,
    borderRadius,
    setBorderRadius,
    resetTheme,
  } = useTheme();

  const fontSizeMap = {
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
  };

  const handleFontSizeChange = (value: number[]) => {
    const sizeValue = value[0];
    const sizeEntry = Object.entries(fontSizeMap).find(([, v]) => v === sizeValue);
    if (sizeEntry) {
      const [fontKey] = sizeEntry;
      setFontSize(fontKey as 'sm' | 'base' | 'lg' | 'xl');
    }
  };

  return (
    <div className="space-y-6">
      {/* Theme Mode Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-5 w-5" />
            Theme Mode
          </CardTitle>
          <CardDescription>Choose how DoubtFlow appears</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup value={theme} onValueChange={(value) => setTheme(value as 'light' | 'dark' | 'auto')}>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="light" id="theme-light" />
                <Label htmlFor="theme-light" className="flex cursor-pointer items-center gap-2 font-normal">
                  <Sun className="h-4 w-4" />
                  Light
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="dark" id="theme-dark" />
                <Label htmlFor="theme-dark" className="flex cursor-pointer items-center gap-2 font-normal">
                  <Moon className="h-4 w-4" />
                  Dark
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="auto" id="theme-auto" />
                <Label htmlFor="theme-auto" className="flex cursor-pointer items-center gap-2 font-normal">
                  <Settings className="h-4 w-4" />
                  Auto
                </Label>
              </div>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Color Scheme Section */}
      <Card>
        <CardHeader>
          <CardTitle>Color Scheme</CardTitle>
          <CardDescription>Select your preferred color palette</CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={colorScheme} onValueChange={(value) => setColorScheme(value as 'blue' | 'purple' | 'emerald' | 'custom')}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="blue">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-blue-500" />
                  Blue (Default)
                </div>
              </SelectItem>
              <SelectItem value="purple">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-purple-500" />
                  Purple
                </div>
              </SelectItem>
              <SelectItem value="emerald">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-emerald-500" />
                  Emerald
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Font Size Section */}
      <Card>
        <CardHeader>
          <CardTitle>Font Size</CardTitle>
          <CardDescription>Adjust text size for readability</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Slider
            value={[fontSizeMap[fontSize]]}
            onValueChange={handleFontSizeChange}
            min={14}
            max={20}
            step={2}
            className="w-full"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>14px (Small)</span>
            <span>{fontSizeMap[fontSize]}px ({fontSize})</span>
            <span>20px (X-Large)</span>
          </div>
        </CardContent>
      </Card>

      {/* Border Radius Section */}
      <Card>
        <CardHeader>
          <CardTitle>Border Radius</CardTitle>
          <CardDescription>Control corner roundness</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup value={borderRadius} onValueChange={(value) => setBorderRadius(value as 'sm' | 'md' | 'lg' | 'full')}>
            <div className="grid grid-cols-4 gap-4">
              <div className="flex flex-col items-center gap-3">
                <RadioGroupItem value="sm" id="radius-sm" className="sr-only" />
                <Label
                  htmlFor="radius-sm"
                  className="h-12 w-12 cursor-pointer border-2 border-muted-foreground/30 bg-muted"
                  style={{ borderRadius: '4px' }}
                />
                <span className="text-sm">Small</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <RadioGroupItem value="md" id="radius-md" className="sr-only" />
                <Label
                  htmlFor="radius-md"
                  className="h-12 w-12 cursor-pointer border-2 border-muted-foreground/30 bg-muted"
                  style={{ borderRadius: '8px' }}
                />
                <span className="text-sm">Medium</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <RadioGroupItem value="lg" id="radius-lg" className="sr-only" />
                <Label
                  htmlFor="radius-lg"
                  className="h-12 w-12 cursor-pointer border-2 border-muted-foreground/30 bg-muted"
                  style={{ borderRadius: '12px' }}
                />
                <span className="text-sm">Large</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <RadioGroupItem value="full" id="radius-full" className="sr-only" />
                <Label
                  htmlFor="radius-full"
                  className="h-12 w-12 cursor-pointer border-2 border-muted-foreground/30 bg-muted"
                  style={{ borderRadius: '9999px' }}
                />
                <span className="text-sm">Full</span>
              </div>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Accent Color Section */}
      <Card>
        <CardHeader>
          <CardTitle>Accent Color</CardTitle>
          <CardDescription>Customize your primary accent color</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-12 w-20 cursor-pointer rounded border border-border"
              aria-label="Select accent color"
            />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground">Current: {accentColor}</Label>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAccentColor('hsl(200 82% 42%)')}
          >
            Reset to Default
          </Button>
        </CardContent>
      </Card>

      {/* Reset Button */}
      <Button
        variant="outline"
        className="w-full"
        onClick={resetTheme}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Reset All Theme Settings
      </Button>
    </div>
  );
};
