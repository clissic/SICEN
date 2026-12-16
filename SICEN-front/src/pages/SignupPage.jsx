import { Link } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";
import { ACCOUNT_CREATION_SUSPENDED_MSG } from "../constants/accountCreation.js";

export function SignupPage() {
  return (
    <Layout>
      <div className="container-sm py-5">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h3 className="mb-3">Nueva cuenta</h3>
            <p className="mb-3">{ACCOUNT_CREATION_SUSPENDED_MSG}</p>
            <p className="text-muted mb-4">
              Un administrador puede crear cuentas desde Gestión de usuarios,
              con un email @armada.mil.uy.
            </p>
            <Link className="btn btn-primary" to="/usuarios/nuevo">
              Ir a crear usuario
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
