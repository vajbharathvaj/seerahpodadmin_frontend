import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { AudioContent } from "./pages/AudioContent";
import { AddTrack } from "./pages/AddTrack";
import { Playlists } from "./pages/Playlists";
import { EditPlaylist } from "./pages/EditPlaylist";
import { Users } from "./pages/Users";
import { Paywall } from "./pages/Paywall";
import { Recommendations } from "./pages/Recommendations";
import { Settings } from "./pages/Settings";
import { SupportInbox } from "./pages/SupportInbox";
import { SupportTicketDetail } from "./pages/SupportTicketDetail";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Dashboard },
      { path: "audio", Component: AudioContent },
      { path: "audio/new", Component: AddTrack },
      { path: "playlists", Component: Playlists },
      { path: "playlists/:id/edit", Component: EditPlaylist },
      { path: "users", Component: Users },
      { path: "paywall", Component: Paywall },
      { path: "recommendations", Component: Recommendations },
      { path: "support", Component: SupportInbox },
      { path: "support/:id", Component: SupportTicketDetail },
      { path: "settings", Component: Settings },
    ],
  },
]);
