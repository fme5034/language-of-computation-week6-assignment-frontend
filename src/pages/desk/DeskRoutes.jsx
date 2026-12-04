// Every address that starts with /desk/ comes to this file.
// Person B: add your own pages here (for example a member's own page at
// /desk/members/:memberId) without changing any file outside this folder.
// The paths below are written WITHOUT the "/desk/" at the front.
import { Navigate, Route, Routes } from "react-router-dom";
import Members from "./Members.jsx";
import MemberAccount from "./MemberAccount.jsx";
import Checkout from "./Checkout.jsx";
import Return from "./Return.jsx";
import Overdue from "./Overdue.jsx";
import Fines from "./Fines.jsx";
import Reservations from "./Reservations.jsx";

export default function DeskRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="members" replace />} />
      <Route path="members" element={<Members />} />
      <Route path="members/:memberId" element={<MemberAccount />} />
      <Route path="checkout" element={<Checkout />} />
      <Route path="return" element={<Return />} />
      <Route path="overdue" element={<Overdue />} />
      <Route path="fines" element={<Fines />} />
      <Route path="reservations" element={<Reservations />} />
      <Route path="*" element={<p>Page not found.</p>} />
    </Routes>
  );
}
