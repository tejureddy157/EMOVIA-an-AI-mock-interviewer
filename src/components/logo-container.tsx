import { Link } from "react-router-dom";

export const LogoContainer = () => {
  return (
    <Link to={"/"}>
      <img
        src="/svg/logo1.svg"
        alt="Logo"
        className="w-10 h-10 object-contain"
      />
    </Link>
  );
};
