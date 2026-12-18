import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Services from "./pages/Services.jsx";
import ServiceDetail from "./pages/ServiceDetail.jsx";
import Documentation from "./pages/Documentation.jsx";
import MediaGallery from "./pages/MediaGallery.jsx";
import PublicAgents from "./pages/PublicAgents.jsx";
import News from "./pages/News.jsx";
import NewsDetail from "./pages/NewsDetail.jsx";
import Contact from "./pages/Contact.jsx";
import Admin from "./pages/Admin.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="admin" element={<Admin />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="qui-sommes-nous" element={<About />} />
        <Route path="bureaux" element={<Services />} />
        <Route path="bureaux/:slug" element={<ServiceDetail />} />
        <Route path="documentation" element={<Documentation />} />
        <Route path="mediatheque" element={<MediaGallery />} />
        <Route path="info-agents" element={<PublicAgents />} />
        <Route path="actualites" element={<News />} />
        <Route path="actualites/:id" element={<NewsDetail />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
