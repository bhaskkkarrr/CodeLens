import { motion } from "motion/react";
import { FaGithub } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router";
import { InlineLoader } from "../components/Loaders";

const Login = () => {
  const { googleSubmit, gitHubSubmit, isAuthenticating } = useAuth();
  const navigate = useNavigate();

  const handleGoogleSubmit = async () => {
    const res = await googleSubmit();
    if (res.success) {
      navigate("/repositories");
    }
  };

  const handleGitHubSubmit = async () => {
    const res = await gitHubSubmit();
    if (res.success) {
      navigate("/repositories");
    }
  };

  return (
    <>
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="min-h-screen flex items-center justify-center p-4 md:p-8"
      >
        <div className="w-full max-w-4xl grid md:grid-cols-5 bg-norway-200 rounded-2xl overflow-hidden">
          {/* Left panel */}
          <div className="md:col-span-2 flex flex-col justify-between gap-8 bg-hunter-green-800 p-6 md:p-8">
            <div>
              <h2 className="text-xl font-semibold font-mono text-white">
                CodeLens
              </h2>
              <p className="text-sm text-norway-300 mt-1">
                Connect. Analyse. Ask.
              </p>
            </div>

            <div className="hidden md:block">
              <h3 className="text-2xl font-semibold text-white leading-snug">
                Simple and secure sign in
              </h3>
              <p className="text-sm text-norway-200 mt-3 leading-relaxed">
                Use your GitHub or Google account. There is no new password to
                remember.
              </p>
            </div>

            <p className="hidden md:block text-xs text-norway-300">
              We care about your privacy and data security.
            </p>
          </div>

          {/* Right panel */}
          <div className="md:col-span-3 flex flex-col justify-center px-6 py-10 md:px-12 md:py-20">
            <h1 className="text-2xl md:text-3xl font-semibold text-hunter-green-900">
              Welcome to CodeLens !!
            </h1>
            <p className="text-sm text-hunter-green-600 mt-2 leading-relaxed">
              CodeLens scans your repository for bugs, security risks and
              quality issues.
            </p>

            <div className="flex flex-col gap-3 mt-8">
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleGitHubSubmit}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-lg bg-hunter-green-700 text-white font-medium hover:bg-hunter-green-900 cursor-pointer"
              >
                {isAuthenticating ? <InlineLoader theme={'dark'} /> : <><FaGithub size={22} />
                  Continue with GitHub
                </>}

              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleGoogleSubmit}
                className="w-full flex items-center justify-center gap-3 py-3 rounded-lg border border-norway-300 text-hunter-green-800 font-medium hover:bg-norway-800/20 cursor-pointer"
              >

                {isAuthenticating ? <InlineLoader theme={'light'} /> : <><FcGoogle size={22} />
                  Continue with Google
                </>}
              </motion.button>
            </div>

            <p className="text-sm text-center text-hunter-green-700 mt-8">
              Secured by  &copy; CodeLens
            </p>
          </div>
        </div>
      </motion.main>
    </>
  );
};

export default Login;