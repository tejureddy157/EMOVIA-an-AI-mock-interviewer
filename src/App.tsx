import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { HomePage, SignInPage, SignUpPage } from "./routes";
import { PublicLayout } from "./layouts/public-layout";
import ProtectedRoute from "./layouts/protected-route";
import MainLayout from "./layouts/main-layout";
import { Generate } from "./views/generate";
import { Dashboard } from "./routes/dashboard";
import { CreateEditPage } from "./routes/create-edit-page";
import { MockLoadPage } from "./routes/mock-load-page";
import { MockInterviewPage } from "./routes/mock-interview-page";
import { Feedback } from "./routes/feedback";

// Pages
import Contact from "./pages/Contact";
import Services from "./pages/Services";
import About from "./pages/About";
import CareerGuidance from "./pages/CareerGuidance";
import ATSResumeBuilder from "./pages/ATSResumeBuilder"; // ✅ NEW

// Fallback component for SSO callback route
const SSOCallbackFallback = () => <div>SSO Callback</div>;

export const App = () => {
  return (
    <Router>
      <Routes>
        {/* public routes */}
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/sign-in/sso-callback" element={<SSOCallbackFallback />} />

        {/* public layout pages */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/services" element={<Services />} />
          <Route path="/about" element={<About />} />
          <Route path="/career-guidance" element={<CareerGuidance />} />
          {/* ✅ New public route */}
          <Route
            path="/services/ats-resume-builder"
            element={<ATSResumeBuilder />}
          />
        </Route>

        {/* protected routes */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/generate" element={<Generate />}>
            <Route index element={<Dashboard />} />
            <Route path=":interviewId" element={<CreateEditPage />} />
            <Route path="interview/:interviewId" element={<MockLoadPage />} />
            <Route
              path="interview/:interviewId/start"
              element={<MockInterviewPage />}
            />
            <Route path="feedback/:interviewId" element={<Feedback />} />
          </Route>
        </Route>
      </Routes>
    </Router>
  );
};
