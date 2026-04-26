import { icons } from 'lucide-react';

export function Icon({ name, size = 20, className = "" }: { name: string, size?: number, className?: string }) {
  // Convert kebab-case to PascalCase for lucide-react keys
  const camelName = name.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');
  const LucideIcon = (icons as any)[camelName];

  if (!LucideIcon) return null;

  return <LucideIcon size={size} className={className} />;
}
