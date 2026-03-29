import React from 'react';
import { useLayout } from '@/contexts/LayoutContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RotateCcw, LayoutGrid, Maximize2, Minimize2 } from 'lucide-react';

export const LayoutPanel: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    layoutDensity,
    setLayoutDensity,
    enableAnimations,
    setEnableAnimations,
    enableTransitions,
    setEnableTransitions,
    compactMode,
    setCompactMode,
    resetLayout,
  } = useLayout();

  return (
    <div className="space-y-6">
      {/* Layout Density Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutGrid className="h-5 w-5" />
            Layout Density
          </CardTitle>
          <CardDescription>Adjust spacing and component sizes</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup value={layoutDensity} onValueChange={(value) => setLayoutDensity(value as 'compact' | 'normal' | 'spacious')}>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="compact" id="density-compact" />
                <Label htmlFor="density-compact" className="flex cursor-pointer items-center gap-3 font-normal">
                  <span>Compact</span>
                  <span className="text-xs text-muted-foreground">Minimal spacing for more content</span>
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="normal" id="density-normal" />
                <Label htmlFor="density-normal" className="flex cursor-pointer items-center gap-3 font-normal">
                  <span>Normal</span>
                  <span className="text-xs text-muted-foreground">Balanced spacing (Default)</span>
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="spacious" id="density-spacious" />
                <Label htmlFor="density-spacious" className="flex cursor-pointer items-center gap-3 font-normal">
                  <span>Spacious</span>
                  <span className="text-xs text-muted-foreground">Extra spacing for comfort</span>
                </Label>
              </div>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Sidebar Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Minimize2 className="h-5 w-5" />
            Sidebar Options
          </CardTitle>
          <CardDescription>Control sidebar visibility</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="sidebar-open"
              checked={sidebarOpen}
              onCheckedChange={(checked) => setSidebarOpen(checked as boolean)}
            />
            <Label htmlFor="sidebar-open" className="cursor-pointer font-normal">
              Show Sidebar
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="sidebar-collapsed"
              checked={sidebarCollapsed}
              onCheckedChange={(checked) => setSidebarCollapsed(checked as boolean)}
              disabled={!sidebarOpen}
            />
            <Label htmlFor="sidebar-collapsed" className="cursor-pointer font-normal" style={{ opacity: sidebarOpen ? 1 : 0.5 }}>
              Collapse Sidebar
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Animations Section */}
      <Card>
        <CardHeader>
          <CardTitle>Motion & Animations</CardTitle>
          <CardDescription>Control visual effects and transitions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="enable-animations"
              checked={enableAnimations}
              onCheckedChange={(checked) => setEnableAnimations(checked as boolean)}
            />
            <Label htmlFor="enable-animations" className="cursor-pointer font-normal">
              Enable Animations
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="enable-transitions"
              checked={enableTransitions}
              onCheckedChange={(checked) => setEnableTransitions(checked as boolean)}
            />
            <Label htmlFor="enable-transitions" className="cursor-pointer font-normal">
              Enable Transitions
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Compact Mode Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Maximize2 className="h-5 w-5" />
            Display Mode
          </CardTitle>
          <CardDescription>Choose your preferred view</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="compact-mode"
              checked={compactMode}
              onCheckedChange={(checked) => setCompactMode(checked as boolean)}
            />
            <Label htmlFor="compact-mode" className="cursor-pointer font-normal">
              Enable Compact Mode
            </Label>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Reduces the size of components and spacing for a more condensed layout
          </p>
        </CardContent>
      </Card>

      {/* Reset Button */}
      <Button
        variant="outline"
        className="w-full"
        onClick={resetLayout}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Reset All Layout Settings
      </Button>
    </div>
  );
};
