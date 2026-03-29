import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { DomainProvider } from "@/contexts/DomainContext";
import { AccessibilityProvider } from "@/contexts/AccessibilityContext";
import { LayoutProvider } from "@/contexts/LayoutContext";
import { Navbar } from "@/components/layout/Navbar";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";

const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Analytics = lazy(() => import("./pages/Analytics"));
const DoubtList = lazy(() => import("./pages/DoubtList"));
const PostDoubt = lazy(() => import("./pages/PostDoubt"));
const DoubtDetail = lazy(() => import("./pages/DoubtDetail"));
const AnonymousDoubt = lazy(() => import("./pages/AnonymousDoubt"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const TeacherQueue = lazy(() => import("./pages/TeacherQueue"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const ModerationPanel = lazy(() => import("./pages/ModerationPanel"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const App = () => (
  <ThemeProvider>
    <AccessibilityProvider>
      <LayoutProvider>
        <LanguageProvider>
          <DomainProvider>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <BrowserRouter>
                  <AuthProvider>
                    <div className="app-shell">
                      <Navbar />
                    <main className="app-main">
                      <Suspense fallback={<PageLoader />}>
                        <Routes>
                          <Route path="/" element={<Landing />} />
                          <Route path="/login" element={<Login />} />
                          <Route path="/register" element={<Register />} />
                          <Route path="/doubts" element={<DoubtList />} />
                          <Route path="/doubts/:id" element={<DoubtDetail />} />
                          <Route path="/doubts/new" element={
                            <ProtectedRoute roles={['student', 'teacher']}>
                              <PostDoubt />
                            </ProtectedRoute>
                          } />
                          <Route path="/doubts/anonymous" element={
                            <ProtectedRoute roles={['student', 'teacher']}>
                              <AnonymousDoubt />
                            </ProtectedRoute>
                          } />
                          <Route path="/dashboard" element={
                            <ProtectedRoute><Dashboard /></ProtectedRoute>
                          } />
                          <Route path="/analytics" element={
                            <ProtectedRoute><Analytics /></ProtectedRoute>
                          } />
                          <Route path="/leaderboard" element={<Leaderboard />} />
                          <Route path="/teacher/queue" element={
                            <ProtectedRoute roles={['teacher', 'admin']}><TeacherQueue /></ProtectedRoute>
                          } />
                          <Route path="/users/:profileId" element={<PublicProfile />} />
                          <Route path="/admin" element={
                            <ProtectedRoute roles={['admin']}><AdminPanel /></ProtectedRoute>
                          } />
                          <Route path="/admin/moderation" element={
                            <ProtectedRoute roles={['admin']}><ModerationPanel /></ProtectedRoute>
                          } />
                          <Route path="/profile" element={
                            <ProtectedRoute><Profile /></ProtectedRoute>
                          } />
                          <Route path="/settings" element={
                            <ProtectedRoute><Settings /></ProtectedRoute>
                          } />
                          <Route path="*" element={<NotFound />} />
                        </Routes>
                      </Suspense>
                    </main>
                  </div>
                </AuthProvider>
              </BrowserRouter>
            </TooltipProvider>
          </QueryClientProvider>
        </DomainProvider>
        </LanguageProvider>
      </LayoutProvider>
    </AccessibilityProvider>
  </ThemeProvider>
);

export default App;
