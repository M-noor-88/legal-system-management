import {
  Scale, Briefcase, Calendar, ClipboardList, FileText, Users,
  Receipt, FileCheck, Building2, Bell, Settings, LogOut,
  ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Eye,
  Download, Upload, X, Check, AlertCircle, Info, Clock,
  Search, Filter, MoreHorizontal, ArrowUpRight, TrendingUp,
  BadgeCheck, CircleDot, Ban, CheckCircle2, AlertTriangle,
  Gavel, Wallet, UserCircle, ShieldCheck, BarChart3, Home,
  ChevronDown, Loader2, RefreshCw, Send, Phone, Mail,
} from 'lucide-react'

export const DomainIcons = {
  // Navigation
  dashboard:     Home,
  cases:         Scale,
  hearings:      Gavel,
  tasks:         ClipboardList,
  documents:     FileText,
  clients:       Users,
  contracts:     FileCheck,
  invoices:      Receipt,
  receipts:      Wallet,
  reports:       BarChart3,
  settings:      Settings,
  notifications: Bell,
  logout:        LogOut,
  users:         UserCircle,
  auditLog:      ShieldCheck,

  // Actions
  add:      Plus,
  edit:     Pencil,
  delete:   Trash2,
  view:     Eye,
  download: Download,
  upload:   Upload,
  send:     Send,
  search:   Search,
  filter:   Filter,
  more:     MoreHorizontal,
  close:    X,
  check:    Check,
  refresh:  RefreshCw,

  // Status
  success: CheckCircle2,
  warning: AlertTriangle,
  error:   AlertCircle,
  info:    Info,
  pending: Clock,
  active:  CircleDot,
  banned:  Ban,
  approved: BadgeCheck,

  // Contact
  phone:    Phone,
  email:    Mail,
  building: Building2,

  // Misc
  loading:      Loader2,
  arrowOut:     ArrowUpRight,
  trending:     TrendingUp,
  chevronDown:  ChevronDown,
  chevronLeft:  ChevronLeft,
  chevronRight: ChevronRight,
} as const
