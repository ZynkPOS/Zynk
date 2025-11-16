'use client';

import { useEffect, useState, useMemo } from 'react';
import { Moon, Sun, Droplet } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';

type ThemeOption = {
  id: 'white' | 'blue' | 'dark';
  label: string;
  icon: typeof Sun;
};

const THEME_OPTIONS: ThemeOption[] = [
  { id: 'white', label: 'White', icon: Sun },
  { id: 'blue', label: 'Blue', icon: Droplet },
  { id: 'dark', label: 'Dark', icon: Moon },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = (theme as ThemeOption['id']) || 'white';
  const currentOption = useMemo(
    () => THEME_OPTIONS.find((option) => option.id === currentTheme) ?? THEME_OPTIONS[0],
    [currentTheme]
  );

  const handleCycle = () => {
    const index = THEME_OPTIONS.findIndex((option) => option.id === currentOption.id);
    const nextOption = THEME_OPTIONS[(index + 1) % THEME_OPTIONS.length];
    setTheme(nextOption.id);
  };

  if (!mounted) {
    return (
      <Button variant='outline' size='sm' className='opacity-0 pointer-events-none'>
        <Sun className='h-4 w-4 mr-2' />
        <span>Theme</span>
      </Button>
    );
  }

  const Icon = currentOption.icon;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleCycle}
      className="pill-button h-9 gap-2 border-border/70"
    >
      <Icon className="h-4 w-4" />
      <span className="text-sm font-medium">{currentOption.label}</span>
    </Button>
  );
}
