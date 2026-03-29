# DoubtFlow - Intelligent Learning Support Platform

A modern, full-featured doubt resolution system for schools, coaching institutes, and learning communities. Built with React, TypeScript, and Supabase for seamless collaboration between students, teachers, and admins with moderation and analytics.

## 📋 Table of Contents

- [✨ Features](#-features)
- [🛠 Tech Stack](#-tech-stack)
- [📁 Project Structure](#-project-structure)
- [📦 Prerequisites](#-prerequisites)
- [🚀 Installation](#-installation)
- [📚 Available Scripts](#-available-scripts)
- [⚙️ Configuration](#️-configuration)
- [🗄️ Database and Backend Setup](#️-database-and-backend-setup)
- [🧪 Testing](#-testing)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

## ✨ Features

### Student Features

- Doubt Posting: Create subject-wise doubts with optional anonymous mode
- Duplicate Detection: Identify similar existing doubts before posting
- Bookmarks: Save important doubts and answers for quick access
- Activity Dashboard: Review personal doubts, answers, and progress
- Reputation and Rewards: Earn points, levels, and seasonal achievements

### Teacher Features

- Teacher Queue: Priority view for unanswered and high-priority doubts
- Subject Specialization: Focus on domain-aligned questions
- Answer Workflow: Post verified answers and improve response quality
- Teacher Analytics: Track contribution and performance insights
- Collaboration: Participate in comments, ratings, and edit-aware workflows

### Admin Features

- Moderation Panel: Review reports and enforce content quality standards
- Teacher Approval: Manage verification workflows for teacher onboarding
- Domain Controls: Configure institutional access and policy constraints
- Audit-Aware Operations: Track sensitive actions and moderation outcomes

### Technical Features

- Role-Based Access Control: Student, teacher, and admin authorization model
- Row Level Security: Database-level protection using Supabase policies
- Image Support: Upload and manage media in doubts, answers, and chat
- Real-time Experience: Polling-based updates and reactive UI patterns
- PWA Support: Service worker + web manifest for app-like behavior
- Responsive UI: Mobile-first layout with reusable component architecture

## 🛠 Tech Stack

### Frontend

- React 18
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui + Radix UI primitives
- React Router
- TanStack React Query

### Backend and Services

- Supabase (Auth, PostgreSQL, RLS, Storage, Edge Functions)
- Supabase Edge Functions:
  - `auto-delete-worker`
  - `send-notification-email`

### Libraries and Utilities

- React Hook Form + Zod
- Recharts
- Lucide React
- Sonner
- date-fns

### Development Tools

- Vitest + Testing Library
- ESLint + TypeScript ESLint
- PostCSS + Tailwind tooling

## 📁 Project Structure

```text
ask-bright-main/
├── src/
│   ├── components/                # Reusable React components
│   │   ├── ui/                    # shadcn/ui component library
│   │   ├── layout/                # Navbar, route wrappers, app shell
│   │   ├── doubts/                # Doubt-specific feature components
│   │   ├── chat/                  # Chat feature components
│   │   └── panels/                # Dashboard/settings panels
│   ├── contexts/                  # Auth/theme/language/domain/accessibility/layout contexts
│   ├── hooks/                     # Custom hooks
│   ├── lib/                       # Business logic and data utilities
│   ├── pages/                     # Route-level pages
│   ├── integrations/supabase/     # Supabase client and generated types
│   └── test/                      # Unit test files and setup
├── supabase/
│   ├── config.toml
│   ├── functions/                 # Edge functions
│   └── migrations/                # SQL migrations and policies
├── public/                        # Static assets, manifest, service worker
├── package.json
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

## 📦 Prerequisites

- Node.js 18.0.0 or higher
- npm 9+ (or Bun 1.0+)
- Supabase project with database + storage enabled
- Git

## 🚀 Installation

### 1. Clone repository

```bash
git clone <your-repository-url>
cd ask-bright-main
```

### 2. Install dependencies

```bash
npm install
# or
bun install
```

### 3. Configure environment variables

Create `.env.local` in project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key
```

### 4. Start development server

```bash
npm run dev
# or
bun run dev
```

Application runs on the Vite dev server (default: `http://localhost:8080` in this project config).

## 📚 Available Scripts

### Development

- `npm run dev` - Start development server
- `npm run preview` - Preview production build locally

### Building

- `npm run build` - Build for production
- `npm run build:dev` - Build in development mode

### Quality and Testing

- `npm run test` - Run unit tests once
- `npm run test:watch` - Run tests in watch mode
- `npm run lint` - Run ESLint checks

## ⚙️ Configuration

### Environment Variables

Required in `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

### Optional Runtime/Infra Configuration

- Supabase storage bucket for images: `doubt-images`
- GitHub Actions monthly cleanup secrets:
  - `SUPABASE_PROJECT_URL`
  - `AUTO_DELETE_WORKER_TOKEN`

## 🗄️ Database and Backend Setup

### Migrations

Apply SQL migrations from `supabase/migrations/` in sequence. These migrations include:

- Role-aware user profiles
- Doubts, answers, comments, bookmarks, reports
- Reputation and rewards systems
- Notifications and profile preferences
- Chat and secure chat tables
- Edit history and soft-delete logs
- Storage and RLS policy updates

### Edge Functions

Deploy required functions:

```bash
supabase functions deploy auto-delete-worker
supabase functions deploy send-notification-email
```

### Scheduled Job

Monthly auto-delete workflow is defined in `.github/workflows/monthly-auto-delete.yml`.

## 🧪 Testing

This project uses Vitest with JSDOM test environment.

```bash
npm run test
```

Current tests are located under `src/test/`.

## 🤝 Contributing

We welcome contributions to improve DoubtFlow.

### Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit changes (`git commit -m "Add your feature"`)
4. Push to branch (`git push origin feature/your-feature`)
5. Open a pull request

### Code Guidelines

- Follow existing project structure and naming conventions
- Keep changes TypeScript-safe and production-aware
- Add/adjust tests for business logic changes
- Keep Supabase migrations and docs in sync
- Prefer secure server-side enforcement for sensitive operations

## 📄 License

This project is licensed under the Apache License 2.0.
See the LICENSE file for full details.

---

Built for scalable, collaborative learning support.
