import {
  BedDouble,
  Plane,
  Receipt,
  Shapes,
  ShoppingBag,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import type { ExpenseCategory } from '@/types/domain'

interface CategoryMeta {
  label: string
  icon: LucideIcon
  /** Fill class for the icon circle (always with on-fill text). */
  fill: string
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  accommodation: { label: 'Accommodation', icon: BedDouble, fill: 'bg-violet' },
  food_drinks: { label: 'Food & Drinks', icon: UtensilsCrossed, fill: 'bg-peach' },
  transport: { label: 'Transport', icon: Plane, fill: 'bg-sky' },
  activities: { label: 'Activities', icon: Ticket, fill: 'bg-lime' },
  shopping: { label: 'Shopping', icon: ShoppingBag, fill: 'bg-pink' },
  other: { label: 'Other', icon: Shapes, fill: 'bg-surface-2 text-text' },
}

export const UNCATEGORISED: CategoryMeta = {
  label: 'No category',
  icon: Receipt,
  fill: 'bg-surface-2 text-text',
}

export function categoryMeta(category: ExpenseCategory | null): CategoryMeta {
  return category ? CATEGORY_META[category] : UNCATEGORISED
}
