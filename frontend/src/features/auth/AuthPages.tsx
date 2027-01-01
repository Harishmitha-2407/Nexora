
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  User as UserIcon,
} from "lucide-react";
import { authApi } from "../../api/endpoints";
import { nexoraApi } from "../../api/nexora";
import { getApiErrorMessage } from "../../api/client";
import { NexoraLogo } from "../../components/ui/NexoraLogo";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { MEMBER_ROLE_CODES } from "../../types";

const AuthLayout: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-gradient-to-br from-navy-900 via-slate-900 to-indigo-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
    <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
      <Link to="/jobs" className="inline-flex justify-center">
        <NexoraLogo light />
      </Link>
      <p className="mt-2 text-xs font-medium text-teal-300 tracking-wide">
        Your Career. Your Network. Your Future.
      </p>
      <h1 className="mt-5 text-2xl font-bold text-white">{title}</h1>
      <p className="mt-1.5 text-sm text-slate-300">{subtitle}</p>
    </div>
    <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div className="bg-white py-8 px-6 shadow-2xl rounded-2xl border border-slate-200">
        {children}
      </div>
    </div>
  </div>
);

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError("");

    try {
      const u = await login(values.email, values.password);
      pushToast(`Welcome back, ${u.full_name}`);

      navigate(
        MEMBER_ROLE_CODES.includes(u.role_code)
          ? "/candidate/dashboard"
          : "/app/dashboard"
      );
    } catch (err) {
      setServerError(getApiErrorMessage(err, "Invalid credentials."));
    }
  };

  return (
    <AuthLayout
      title="Sign in to NEXORA"
      subtitle="Professional networking, AI career tools, and smart hiring"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="email"
              {...register("email")}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              placeholder="you@company.com"
            />
          </div>
          {errors.email && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <PasswordInput
            leftIcon={<Lock className="h-4 w-4 text-slate-400" />}
            {...register("password")}
            autoComplete="current-password"
            placeholder="••••••••"
          />

          {errors.password && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 rounded-lg bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700 disabled:opacity-50"
        >
          {isSubmitting ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200 text-center text-sm text-slate-600 space-y-2">
        <p>
          Looking for a job?{" "}
          <Link
            to="/register/candidate"
            className="font-semibold text-brand-600 hover:underline"
          >
            Create Candidate Account
          </Link>
        </p>

        <p>
          Hiring for your team?{" "}
          <Link
            to="/register/company"
            className="font-semibold text-accent-600 hover:underline"
          >
            Register Company
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

const candidateSchema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email required"),
  phone: z.string().optional(),
  role_code: z.enum([
    "PROFESSIONAL",
    "JOB_SEEKER",
    "STUDENT_FRESHER",
    "CAREER_MENTOR",
    "CANDIDATE",
  ]),
  password: z.string().min(8, "Password must be at least 8 characters"),

  // Zod 4-compatible consent validation
  consent_data_processing: z.literal(true, {
    error: "You must consent to data processing",
  }),
});

export const CandidateRegisterPage: React.FC = () => {
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof candidateSchema>>({
    resolver: zodResolver(candidateSchema),
    defaultValues: {
      consent_data_processing: true,
      role_code: "JOB_SEEKER",
    },
  });

  const onSubmit = async (values: z.infer<typeof candidateSchema>) => {
    setServerError("");

    try {
      await nexoraApi.registerMember(values);
      pushToast(
        "Registration successful! Sign in to launch your NEXORA workspace."
      );
      navigate("/login");
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout
      title="Join NEXORA"
      subtitle="Build your Career Passport, network, and discover AI-matched roles"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            I am joining as
          </label>
          <select
            {...register("role_code")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="JOB_SEEKER">Job Seeker</option>
            <option value="PROFESSIONAL">Professional Member</option>
            <option value="STUDENT_FRESHER">Student / Fresher</option>
            <option value="CAREER_MENTOR">Career Mentor</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Full Name
          </label>
          <div className="relative">
            <UserIcon className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              {...register("full_name")}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Jane Doe"
            />
          </div>
          {errors.full_name && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.full_name.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Email
          </label>
          <input
            type="email"
            {...register("email")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            placeholder="jane@example.com"
          />
          {errors.email && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Phone (optional)
          </label>
          <input
            {...register("phone")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            placeholder="+1 555 234 5678"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Password
          </label>
          <PasswordInput
            {...register("password")}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
          />
          {errors.password && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <label className="flex items-start gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            {...register("consent_data_processing")}
            className="mt-0.5 rounded"
          />
          <span>
            I consent to SmartATS processing my resume and application data for
            recruitment purposes.
          </span>
        </label>

        {errors.consent_data_processing && (
          <p className="text-xs text-rose-600">
            {errors.consent_data_processing.message}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 rounded-lg bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700 disabled:opacity-50"
        >
          {isSubmitting ? "Creating account..." : "Register as Candidate"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        Already registered?{" "}
        <Link to="/login" className="text-brand-600 font-semibold hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

const companySchema = z.object({
  company_name: z.string().min(2, "Company name is required"),
  industry: z.string().optional(),
  location: z.string().optional(),
  full_name: z.string().min(2, "Admin full name is required"),
  email: z.string().email("Valid work email required"),
  password: z.string().min(8, "Minimum 8 characters"),
});

export const CompanyRegisterPage: React.FC = () => {
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof companySchema>>({
    resolver: zodResolver(companySchema),
  });

  const onSubmit = async (values: z.infer<typeof companySchema>) => {
    setServerError("");

    try {
      await authApi.registerCompany(values);
      pushToast("Company workspace created! Please sign in.");
      navigate("/login");
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout
      title="Register Your Company"
      subtitle="Launch your multi-tenant AI hiring workspace"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Company Name
          </label>
          <div className="relative">
            <Building2 className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              {...register("company_name")}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Acme AI Systems"
            />
          </div>
          {errors.company_name && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.company_name.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Industry
            </label>
            <input
              {...register("industry")}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Software"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              HQ Location
            </label>
            <input
              {...register("location")}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Bengaluru"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Administrator Name
          </label>
          <input
            {...register("full_name")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            placeholder="Alex Rivera"
          />
          {errors.full_name && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.full_name.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Work Email
          </label>
          <input
            type="email"
            {...register("email")}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            placeholder="alex@acme.com"
          />
          {errors.email && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Password
          </label>
          <PasswordInput
            {...register("password")}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
          />
          {errors.password && (
            <p className="text-xs text-rose-600 mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 rounded-lg bg-accent-600 text-white font-semibold text-sm hover:bg-teal-700 disabled:opacity-50"
        >
          {isSubmitting ? "Creating workspace..." : "Create Company Workspace"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="text-brand-600 font-semibold hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We will send reset instructions to your verified email"
    >
      {sent ? (
        <div className="text-center space-y-3">
          <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
          <p className="text-sm text-slate-700">
            If an account exists for <strong>{email}</strong>, a reset link has
            been sent.
          </p>
          <Link
            to="/login"
            className="inline-block text-sm font-semibold text-brand-600 hover:underline"
          >
            Return to login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your account email"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [err, setErr] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    try {
      await authApi.resetPassword({
        token,
        new_password: password,
      });
      setStatusMsg("Password updated successfully! You can now sign in.");
    } catch (error) {
      setErr(getApiErrorMessage(error));
    }
  };

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter a strong password for your account"
    >
      {statusMsg ? (
        <div className="text-center space-y-3">
          <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
          <p className="text-sm text-slate-700">{statusMsg}</p>
          <Link
            to="/login"
            className="inline-block text-sm font-semibold text-brand-600 hover:underline"
          >
            Sign in now
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {err && (
            <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">
              {err}
            </div>
          )}

          <PasswordInput
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="New password (min 8 chars)"
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-brand-600 text-white font-semibold text-sm"
          >
            Reset Password
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState(
    "Verifying your email address..."
  );

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("Verification token is missing.");
      return;
    }

    authApi
      .verifyEmail(token)
      .then(() => {
        setState("ok");
        setMessage("Your email has been verified! You can now sign in.");
      })
      .catch((err) => {
        setState("error");
        setMessage(
          getApiErrorMessage(err, "Verification link invalid or expired.")
        );
      });
  }, [token]);

  return (
    <AuthLayout
      title="Email Verification"
      subtitle="Confirming your SmartATS account"
    >
      <div className="text-center space-y-4">
        <p
          className={`text-sm font-medium ${
            state === "error" ? "text-rose-600" : "text-slate-700"
          }`}
        >
          {message}
        </p>

        <Link
          to="/login"
          className="inline-block px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold"
        >
          Go to Login
        </Link>
      </div>
    </AuthLayout>
  );
};
