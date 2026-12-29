import {Routes, Route} from "react-router-dom";
import Navbar from "./components/Navbar";
import Register from "./pages/Register";
import { AuthProvider } from "./context/AuthContexxt";
import { useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Jobs from "./pages/Jobs";
import PostJob from "./pages/PostJob";
import Applications from "./pages/Applications";
import MyApplications from "./pages/MyApplications";
import ProtectedRoute from "./components/ProtectedRoute";
import JobDetails from "./pages/JobDetails";
import Landing from "./pages/Landing";
import "./App.css";

function AppRoutes() {
    const {loading} = useAuth();
    if (loading) {
        return <div>Loading CareerConnect...</div>;
    }
    return(
      <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:jobId" element={<JobDetails />} />
        <Route element={<ProtectedRoute allowRoles={['recruiter']} />}>
          <Route path="/post-job" element={<PostJob />} />
        </Route>
        <Route path="/applications" element={<Applications />} />
        <Route element={<ProtectedRoute allowRoles={['candidate']} />}>
          <Route path="/my-applications" element={<MyApplications />} />
        </Route>
        <Route path="/unauthorized" element={<h2>Unauthorized Access</h2>} />
        <Route path="*" element={<h2>Page Not Found</h2>} />
      </Routes>
      </> 

    );
  }
function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;