import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { SignupPage } from "./pages/SignupPage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { SkipperDispatchPage } from "./pages/SkipperDispatchPage.jsx";
import { SkipperMyDocumentationPage } from "./pages/SkipperMyDocumentationPage.jsx";
import { SkipperMyVesselsPage } from "./pages/SkipperMyVesselsPage.jsx";
import { GestionUnidadesPage } from "./pages/GestionUnidadesPage.jsx";
import { SumarUnidadPage } from "./pages/SumarUnidadPage.jsx";
import { ModificarUnidadPage } from "./pages/ModificarUnidadPage.jsx";
import { BorrarUnidadPage } from "./pages/BorrarUnidadPage.jsx";
import { MiUnidadPage } from "./pages/MiUnidadPage.jsx";
import { MiUnidadDivisionPage } from "./pages/MiUnidadDivisionPage.jsx";
import { MiUnidadDivisionMenuItemPage } from "./pages/MiUnidadDivisionMenuItemPage.jsx";
import { MiUnidadEmpreDivisionItemPage } from "./pages/MiUnidadEmpreDivisionItemPage.jsx";
import { MiUnidadEmpreBorderMenuPage } from "./pages/MiUnidadEmprePatrolsPage.jsx";
import { MiUnidadAreaPage } from "./pages/MiUnidadAreaPage.jsx";
import { SportMovementsMenuPage } from "./pages/SportMovementsMenuPage.jsx";
import { SportMovementsDispatchesPage } from "./pages/SportMovementsDispatchesPage.jsx";
import { SportMovementsArrivalsPage } from "./pages/SportMovementsArrivalsPage.jsx";
import { SportMovementsDelayedPage } from "./pages/SportMovementsDelayedPage.jsx";
import { BuquesMenuPage } from "./pages/BuquesMenuPage.jsx";
import { NewShipPage } from "./pages/NewShipPage.jsx";
import { AllShipsPage } from "./pages/AllShipsPage.jsx";
import { ShipCertificatesPage } from "./pages/ShipCertificatesPage.jsx";
import { EditShipPage } from "./pages/EditShipPage.jsx";
import { GenteMarMenuPage } from "./pages/GenteMarMenuPage.jsx";
import { GenteMarPlaceholderPage } from "./pages/GenteMarPlaceholderPage.jsx";
import { NewSeafarerPage } from "./pages/NewSeafarerPage.jsx";
import { SeafarerConsultPage } from "./pages/SeafarerConsultPage.jsx";
import { SeafarerDeletePage } from "./pages/SeafarerDeletePage.jsx";
import { SeafarerMetadataPage } from "./pages/SeafarerMetadataPage.jsx";
import { CarFinesMenuPage } from "./pages/CarFinesMenuPage.jsx";
import { CarFineFormPage } from "./pages/CarFineFormPage.jsx";
import { AllCarFinesPage } from "./pages/AllCarFinesPage.jsx";
import { UserFinesPage } from "./pages/UserFinesPage.jsx";
import { UpdatePasswordPage } from "./pages/UpdatePasswordPage.jsx";
import { MfaSetupPage } from "./pages/MfaSetupPage.jsx";
import { UpdateDataPage } from "./pages/UpdateDataPage.jsx";
import { NewAccountPage } from "./pages/NewAccountPage.jsx";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage.jsx";
import { ResetPasswordPage } from "./pages/ResetPasswordPage.jsx";
import { ShipFinesMenuPage } from "./pages/ShipFinesMenuPage.jsx";
import { ShipFineFormPage } from "./pages/ShipFineFormPage.jsx";
import { AllShipFinesPage } from "./pages/AllShipFinesPage.jsx";
import { VoidShipFinePage } from "./pages/VoidShipFinePage.jsx";
import { PersonalFinesMenuPage } from "./pages/PersonalFinesMenuPage.jsx";
import { PersonalFineFormPage } from "./pages/PersonalFineFormPage.jsx";
import { AllPersonalFinesPage } from "./pages/AllPersonalFinesPage.jsx";
import { VoidPersonalFinePage } from "./pages/VoidPersonalFinePage.jsx";
import { FinesManagementPage } from "./pages/FinesManagementPage.jsx";
import { UpdateCarFinePage } from "./pages/UpdateCarFinePage.jsx";
import { VoidCarFinePage } from "./pages/VoidCarFinePage.jsx";
import { ToolsMenuPage } from "./pages/ToolsMenuPage.jsx";
import { ToolEmbedPage } from "./pages/ToolEmbedPage.jsx";
import { UsersMenuPage } from "./pages/UsersMenuPage.jsx";
import { NewUserPage } from "./pages/NewUserPage.jsx";
import { RejectAccountRequestPage } from "./pages/RejectAccountRequestPage.jsx";
import { AllUsersPage } from "./pages/AllUsersPage.jsx";
import { UpdateUserPage } from "./pages/UpdateUserPage.jsx";
import { DeleteUserPage } from "./pages/DeleteUserPage.jsx";
import { CustodyHistoryPage } from "./pages/CustodyHistoryPage.jsx";
import { OriginDataPage } from "./pages/OriginDataPage.jsx";
import { EvidenciaDigitalMenuPage } from "./pages/EvidenciaDigitalMenuPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";
import { EstadoRectorPuertosPage } from "./pages/EstadoRectorPuertosPage.jsx";
import { CentinelaPage } from "./pages/CentinelaPage.jsx";
import { InspectionsMenuPage } from "./pages/InspectionsMenuPage.jsx";
import { ConsultInspectionsListPage } from "./pages/ConsultInspectionsListPage.jsx";
import { VoidInspectionPage } from "./pages/VoidInspectionPage.jsx";
import { InspectionsPlaceholderPage } from "./pages/InspectionsPlaceholderPage.jsx";
import { CreateInspectionPage } from "./pages/CreateInspectionPage.jsx";
import { OserpMenuPage } from "./pages/OserpMenuPage.jsx";
import { OserpAltaPage } from "./pages/OserpAltaPage.jsx";
import { OserpCodesPage } from "./pages/OserpCodesPage.jsx";
import { OserpDeficiencyAssistantPage } from "./pages/OserpDeficiencyAssistantPage.jsx";
import { ManualUsuarioPage } from "./pages/ManualUsuarioPage.jsx";
import { PresentacionPage } from "./pages/PresentacionPage.jsx";
import { UserTutorialRequiredPage } from "./pages/UserTutorialRequiredPage.jsx";

function Landing() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-5 text-center">Cargando…</div>;
  }
  if (user) {
    return <Navigate to="/home" replace />;
  }
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/signup"
        element={
          <ProtectedRoute admin>
            <SignupPage />
          </ProtectedRoute>
        }
      />
      <Route path="/solicitar-cuenta" element={<NewAccountPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/restablecer" element={<ResetPasswordPage />} />

      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/skipper/solicitar-despacho"
        element={
          <ProtectedRoute>
            <SkipperDispatchPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/skipper/mi-documentacion"
        element={
          <ProtectedRoute>
            <SkipperMyDocumentationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/skipper/mis-barcos"
        element={
          <ProtectedRoute>
            <SkipperMyVesselsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/manual-usuario"
        element={
          <ProtectedRoute>
            <ManualUsuarioPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/presentacion"
        element={
          <ProtectedRoute superAdmin>
            <PresentacionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tutorial-requerido"
        element={
          <ProtectedRoute>
            <UserTutorialRequiredPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gestion-unidades"
        element={
          <ProtectedRoute>
            <GestionUnidadesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gestion-unidades/sumar"
        element={
          <ProtectedRoute admin>
            <SumarUnidadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gestion-unidades/modificar"
        element={
          <ProtectedRoute admin>
            <ModificarUnidadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gestion-unidades/borrar"
        element={
          <ProtectedRoute admin>
            <BorrarUnidadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad"
        element={
          <ProtectedRoute>
            <MiUnidadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/patrullas-de-frontera"
        element={
          <Navigate
            to="/mi-unidad/division-i/frontera/patrullas-de-frontera"
            replace
          />
        }
      />
      <Route
        path="/mi-unidad/areas/movimientos-deportivos/despachos"
        element={
          <ProtectedRoute>
            <SportMovementsDispatchesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/areas/movimientos-deportivos/arribos"
        element={
          <ProtectedRoute>
            <SportMovementsArrivalsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/areas/movimientos-deportivos/demorados"
        element={
          <ProtectedRoute>
            <SportMovementsDelayedPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/areas/movimientos-deportivos/arribados"
        element={
          <ProtectedRoute>
            <Navigate
              to="/mi-unidad/areas/movimientos-deportivos/arribos"
              replace
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/areas/movimientos-deportivos"
        element={
          <ProtectedRoute>
            <SportMovementsMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/areas/:areaSlug"
        element={
          <ProtectedRoute>
            <MiUnidadAreaPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/p3-planes-y-operaciones/control-de-fronteras/:menuSlug"
        element={
          <ProtectedRoute>
            <MiUnidadEmpreBorderMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/:divisionSlug/:itemSlug"
        element={
          <ProtectedRoute>
            <MiUnidadEmpreDivisionItemPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/:divisionSlug/:sectionSlug/:itemSlug"
        element={
          <ProtectedRoute>
            <MiUnidadDivisionMenuItemPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mi-unidad/:divisionSlug"
        element={
          <ProtectedRoute>
            <MiUnidadDivisionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques"
        element={
          <ProtectedRoute>
            <BuquesMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/nuevo"
        element={
          <ProtectedRoute>
            <NewShipPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/todos"
        element={
          <ProtectedRoute>
            <AllShipsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/certificados/:vesselId"
        element={
          <ProtectedRoute>
            <ShipCertificatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/editar/:vesselId"
        element={
          <ProtectedRoute>
            <EditShipPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/editar"
        element={
          <ProtectedRoute>
            <AllShipsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-buques/eliminar"
        element={
          <ProtectedRoute admin>
            <AllShipsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-gente-mar"
        element={
          <ProtectedRoute>
            <GenteMarMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-gente-mar/nuevo"
        element={
          <ProtectedRoute>
            <NewSeafarerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-gente-mar/todos"
        element={
          <ProtectedRoute>
            <SeafarerConsultPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-gente-mar/editar"
        element={
          <ProtectedRoute>
            <SeafarerMetadataPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/base-gente-mar/eliminar"
        element={
          <ProtectedRoute admin>
            <SeafarerDeletePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mis-multas"
        element={
          <ProtectedRoute>
            <UserFinesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cambiar-clave"
        element={
          <ProtectedRoute>
            <UpdatePasswordPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/seguridad/mfa"
        element={
          <ProtectedRoute>
            <MfaSetupPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/actualizar-datos"
        element={
          <ProtectedRoute>
            <UpdateDataPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas"
        element={
          <ProtectedRoute>
            <FinesManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/buques"
        element={
          <ProtectedRoute>
            <ShipFinesMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/buques/nueva"
        element={
          <ProtectedRoute>
            <ShipFineFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/buques/todas"
        element={
          <ProtectedRoute>
            <AllShipFinesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/buques/anular"
        element={
          <ProtectedRoute>
            <VoidShipFinePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/personales"
        element={
          <ProtectedRoute>
            <PersonalFinesMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/personales/nueva"
        element={
          <ProtectedRoute>
            <PersonalFineFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/personales/todas"
        element={
          <ProtectedRoute>
            <AllPersonalFinesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/personales/anular"
        element={
          <ProtectedRoute>
            <VoidPersonalFinePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/vehiculos"
        element={
          <ProtectedRoute>
            <CarFinesMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/vehiculos/nueva"
        element={
          <ProtectedRoute>
            <CarFineFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/vehiculos/todas"
        element={
          <ProtectedRoute>
            <AllCarFinesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/vehiculos/modificar"
        element={
          <ProtectedRoute>
            <UpdateCarFinePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/multas/vehiculos/anular"
        element={
          <ProtectedRoute>
            <VoidCarFinePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/centinela"
        element={
          <ProtectedRoute>
            <CentinelaPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos"
        element={
          <ProtectedRoute>
            <EstadoRectorPuertosPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/inspecciones"
        element={
          <ProtectedRoute>
            <InspectionsMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/inspecciones/nueva"
        element={
          <ProtectedRoute>
            <CreateInspectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/inspecciones/modificar"
        element={
          <ProtectedRoute>
            <ConsultInspectionsListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/inspecciones/anular"
        element={
          <ProtectedRoute admin>
            <VoidInspectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/oserp"
        element={
          <ProtectedRoute>
            <OserpMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/oserp/alta"
        element={
          <ProtectedRoute admin>
            <OserpAltaPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/oserp/codigos-reglamentos"
        element={
          <ProtectedRoute>
            <OserpCodesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/estado-rector-puertos/oserp/asistente-deficiencias"
        element={
          <ProtectedRoute>
            <OserpDeficiencyAssistantPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/herramientas"
        element={
          <ProtectedRoute>
            <ToolsMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/herramientas/mapas"
        element={
          <ProtectedRoute>
            <Navigate to="/herramientas" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/herramientas/meteorologia"
        element={
          <ProtectedRoute>
            <Navigate to="/herramientas" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/herramientas/otras"
        element={
          <ProtectedRoute>
            <Navigate to="/herramientas" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/herramientas/:slug"
        element={
          <ProtectedRoute>
            <ToolEmbedPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios"
        element={
          <ProtectedRoute admin>
            <UsersMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/evidencia-digital"
        element={
          <ProtectedRoute admin>
            <EvidenciaDigitalMenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/evidencia-digital/custodia"
        element={
          <ProtectedRoute admin>
            <CustodyHistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/evidencia-digital/datos-origen"
        element={
          <ProtectedRoute admin>
            <OriginDataPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/custodia"
        element={
          <ProtectedRoute admin>
            <Navigate to="/evidencia-digital/custodia" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/datos-origen"
        element={
          <ProtectedRoute admin>
            <Navigate to="/evidencia-digital/datos-origen" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/nuevo"
        element={
          <ProtectedRoute admin>
            <NewUserPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/rechazar-solicitud"
        element={
          <ProtectedRoute admin>
            <RejectAccountRequestPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/todos"
        element={
          <ProtectedRoute admin>
            <AllUsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/editar"
        element={
          <ProtectedRoute admin>
            <UpdateUserPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/usuarios/eliminar"
        element={
          <ProtectedRoute admin>
            <DeleteUserPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
