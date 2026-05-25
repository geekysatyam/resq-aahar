import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthModal } from "@/contexts/AuthModalContext";

const Login = () => {
  const { user } = useAuth();
  const { openLogin } = useAuthModal();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate("/dashboard", { replace: true });
    } else {
      openLogin();
      navigate("/", { replace: true });
    }
  }, [user, openLogin, navigate]);

  return null;
};

export default Login;
