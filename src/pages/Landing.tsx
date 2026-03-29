import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { BookOpen, Sparkles, Shield, Users, ArrowRight, MessageSquare, CheckCircle2 } from 'lucide-react';

const Landing = () => {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden py-24 md:py-36">
        <div className="absolute inset-0 gradient-hero opacity-5" />
        <div className="container relative z-10 text-center">
          <div className="mx-auto max-w-3xl animate-fade-in">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm text-primary">
              <Sparkles className="h-4 w-4" /> AI-Powered Academic Support
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Clear Your Doubts,{' '}
              <span className="text-gradient">Accelerate Learning</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              Post subject-wise doubts and learn from verified explanations by teachers and peers.
            </p>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link to="/register">
                <Button size="lg" className="gap-2 px-8 shadow-elevated">
                  Get Started Free <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/doubts">
                <Button variant="outline" size="lg" className="gap-2 px-8">
                  Browse Doubts
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-card border-y border-border">
        <div className="container">
          <div className="text-center mb-14">
            <h2 className="font-display text-3xl font-bold text-foreground">How It Works</h2>
            <p className="mt-3 text-muted-foreground">Three simple steps to get your doubts resolved</p>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { icon: MessageSquare, title: 'Post Your Doubt', desc: 'Select a subject, describe your question, and tag it for easy discovery.' },
              { icon: Sparkles, title: 'Get AI Suggestions', desc: 'Our AI instantly generates a detailed explanation to help you understand.' },
              { icon: CheckCircle2, title: 'Verified Answers', desc: 'Teachers verify the best answers so you can trust what you learn.' },
            ].map((f, i) => (
              <div key={i} className="group rounded-xl border border-border bg-background p-6 transition-all hover:shadow-card hover:-translate-y-1"
                   style={{ animationDelay: `${i * 100}ms` }}>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-semibold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="py-20">
        <div className="container">
          <div className="text-center mb-14">
            <h2 className="font-display text-3xl font-bold text-foreground">Built for Everyone</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: Users, title: 'Students', items: ['Post doubts by subject', 'View AI suggestions', 'Upvote best answers', 'Track resolution rate'] },
              { icon: BookOpen, title: 'Teachers', items: ['View subject doubts', 'Verify correct answers', 'Moderate content', 'Guide students'] },
              { icon: Shield, title: 'Admins', items: ['Manage all users', 'Analytics dashboard', 'Monitor AI usage', 'Content moderation'] },
            ].map((r, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-hero">
                    <r.icon className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-foreground">{r.title}</h3>
                </div>
                <ul className="space-y-2">
                  {r.items.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© 2026 DoubtFlow. Built with Lovable AI.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
