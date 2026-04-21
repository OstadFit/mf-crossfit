import { useEffect, useMemo, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBk7qRLCObnxKQ02WjnvXgyH1H6xN0_j-g",
  authDomain: "mf-crossfit-2.firebaseapp.com",
  projectId: "mf-crossfit-2",
  storageBucket: "mf-crossfit-2.firebasestorage.app",
  messagingSenderId: "1055787915435",
  appId: "1:1055787915435:web:79cbe7482d5bfd5f007fee",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const ADMIN_PASSWORD = "205020";

const initialMembers = [
  { name: "Achraf", pin: "2121" },
  { name: "Asmae", pin: "2122" },
  { name: "Ayoub", pin: "2123" },
  { name: "Boutaina", pin: "2124" },
  { name: "Camélia", pin: "2125" },
  { name: "El Aya", pin: "2126" },
  { name: "El mehdi", pin: "2127" },
  { name: "Fatem", pin: "2050" },
  { name: "Hajar", pin: "2128" },
  { name: "Hamza", pin: "2129" },
  { name: "Hiba", pin: "2130" },
  { name: "Houda", pin: "2131" },
  { name: "Iliass", pin: "2132" },
  { name: "Imane", pin: "2133" },
  { name: "Karim", pin: "2134" },
  { name: "Kawtar", pin: "2135" },
  { name: "Latifa", pin: "2136" },
  { name: "Marouane", pin: "2137" },
  { name: "Marwa", pin: "2138" },
  { name: "Meryem", pin: "2139" },
  { name: "Nassima", pin: "2140" },
  { name: "Oumaima", pin: "2141" },
  { name: "Simo", pin: "2142" },
  { name: "T.Aya", pin: "2143" },
  { name: "Youssef 1", pin: "2144" },
  { name: "Youssef 2", pin: "2145" },
  { name: "Youssef / Neil", pin: "2146" },
];

const makeAvatar = (name) => {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
};

export default function CrossfitReservationSite() {
  const sessions = [
    { dayKey: 1, dayLabel: "Lundi", time: "19:00 - 20:00" },
    { dayKey: 2, dayLabel: "Mardi", time: "19:00 - 20:00" },
    { dayKey: 4, dayLabel: "Jeudi", time: "19:00 - 20:00" },
    { dayKey: 5, dayLabel: "Vendredi", time: "19:00 - 20:00" },
    { dayKey: 6, dayLabel: "Samedi", time: "12:30 - 13:30" },
  ];

  const today = new Date();
  const day = today.getDay();
  const todaySession = sessions.find((s) => s.dayKey === day);

  const currentMinutes = today.getHours() * 60 + today.getMinutes();
  const reservationWindow =
    day === 6
      ? { start: 8 * 60, end: 11 * 60 + 30, label: "08:00 - 11:30" }
      : { start: 8 * 60, end: 18 * 60, label: "08:00 - 18:00" };
  const isReservationOpen =
    !!todaySession &&
    currentMinutes >= reservationWindow.start &&
    currentMinutes <= reservationWindow.end;

  const minRequired = 4;
  const maxMembers = 15;

  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [selectedName, setSelectedName] = useState("");
  const [pin, setPin] = useState("");
  const [reservationsList, setReservationsList] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [adminPassword, setAdminPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [adminActionMessage, setAdminActionMessage] = useState("");
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPin, setNewMemberPin] = useState("");

  const todayDateKey = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, [today]);

  const sessionId = todaySession ? `${todayDateKey}-${todaySession.dayLabel}` : null;

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => a.name.localeCompare(b.name));
  }, [members]);

  const sortedReservations = useMemo(() => {
    return [...reservationsList].sort((a, b) => a.memberName.localeCompare(b.memberName));
  }, [reservationsList]);

  const confirmedReservations = sortedReservations.slice(0, maxMembers);
  const waitlist = sortedReservations.slice(maxMembers);
  const reservedNames = sortedReservations.map((item) => item.memberName);
  const remaining = Math.max(maxMembers - confirmedReservations.length, 0);
  const isConfirmed = confirmedReservations.length >= minRequired;
  const isFull = confirmedReservations.length >= maxMembers;
  const isReservationClosed = !isReservationOpen;

  const todayLabel = useMemo(() => {
    return today.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }, [today]);

  useEffect(() => {
    const bootstrapMembersIfNeeded = async () => {
      try {
        const membersCollection = collection(db, "members");
        const existingMembers = await getDocs(membersCollection);

        if (existingMembers.empty) {
          await Promise.all(
            initialMembers.map((member) =>
              addDoc(membersCollection, {
                name: member.name,
                pin: member.pin,
                createdAt: serverTimestamp(),
              })
            )
          );
        }
      } catch {
        setAdminActionMessage("Erreur lors de l’initialisation des membres.");
      }
    };

    bootstrapMembersIfNeeded();
  }, []);

  useEffect(() => {
    const membersQuery = query(collection(db, "members"), orderBy("name"));

    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        const docs = snapshot.docs
          .map((item) => ({
            id: item.id,
            name: item.data()?.name,
            pin: item.data()?.pin,
          }))
          .filter((item) => item.name && item.pin);

        setMembers(docs);
        setMembersLoading(false);
      },
      () => {
        setMembersLoading(false);
        setAdminActionMessage("Erreur de chargement des membres.");
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionId) {
      setReservationsList([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, "reservations"), where("sessionId", "==", sessionId));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs
          .map((item) => ({
            id: item.id,
            memberName: item.data()?.memberName,
          }))
          .filter((item) => item.memberName);

        setReservationsList(docs);
        setLoading(false);
      },
      () => {
        setMessage("Erreur de chargement des réservations.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [sessionId]);

  const handleReservation = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!todaySession || !sessionId) {
      setMessage("Pas de séance aujourd’hui.");
      return;
    }

    if (!isReservationOpen) {
      setMessage(`Les réservations sont ouvertes de ${reservationWindow.label}.`);
      return;
    }

    if (!selectedName) {
      setMessage("Veuillez choisir votre nom.");
      return;
    }

    if (!pin.trim()) {
      setMessage("Veuillez entrer votre code.");
      return;
    }

    const member = members.find((item) => item.name === selectedName);
    if (!member) {
      setMessage("Membre introuvable.");
      return;
    }

    if (member.pin !== pin.trim()) {
      setMessage("Code incorrect.");
      return;
    }

    const alreadyReservedLocal = reservedNames.some(
      (reservedName) => reservedName.toLowerCase() === selectedName.toLowerCase()
    );

    if (alreadyReservedLocal) {
      setMessage("Vous avez déjà réservé cette séance.");
      return;
    }

    try {
      setSubmitting(true);

      await addDoc(collection(db, "reservations"), {
        sessionId,
        sessionDate: todayDateKey,
        sessionDay: todaySession.dayLabel,
        sessionTime: todaySession.time,
        memberName: selectedName,
        createdAt: serverTimestamp(),
      });

      setSelectedName("");
      setPin("");
      setMessage(isFull ? "Ajouté en liste d’attente." : "Réservation confirmée.");
    } catch {
      setMessage("Erreur lors de la réservation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminPassword === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setShowAdminPanel(true);
      setAdminPassword("");
      setAdminActionMessage("Connexion admin réussie.");
      return;
    }
    setAdminActionMessage("Mot de passe admin incorrect.");
  };

  const handleAdminLogout = () => {
    setIsAdmin(false);
    setAdminPassword("");
    setAdminName("");
    setAdminActionMessage("Déconnexion admin réussie.");
  };

  const handleAdminAddReservation = async (e) => {
    e.preventDefault();
    setAdminActionMessage("");

    if (!todaySession || !sessionId) {
      setAdminActionMessage("Pas de séance aujourd’hui.");
      return;
    }

    if (!isReservationOpen) {
      setAdminActionMessage(`Les réservations sont ouvertes de ${reservationWindow.label}.`);
      return;
    }

    if (!adminName) {
      setAdminActionMessage("Choisissez un membre.");
      return;
    }

    const alreadyReserved = reservedNames.some(
      (reservedName) => reservedName.toLowerCase() === adminName.toLowerCase()
    );
    if (alreadyReserved) {
      setAdminActionMessage("Ce membre a déjà réservé.");
      return;
    }

    try {
      setAdminSubmitting(true);
      await addDoc(collection(db, "reservations"), {
        sessionId,
        sessionDate: todayDateKey,
        sessionDay: todaySession.dayLabel,
        sessionTime: todaySession.time,
        memberName: adminName,
        createdAt: serverTimestamp(),
      });
      setAdminName("");
      setAdminActionMessage(isFull ? "Ajouté en liste d’attente." : "Réservation ajoutée par admin.");
    } catch {
      setAdminActionMessage("Erreur lors de l’ajout.");
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleDeleteReservation = async (reservationId) => {
    try {
      setAdminActionMessage("");
      await deleteDoc(doc(db, "reservations", reservationId));
      setAdminActionMessage("Réservation supprimée.");
    } catch {
      setAdminActionMessage("Erreur lors de la suppression.");
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setAdminActionMessage("");

    const cleanName = newMemberName.trim();
    const cleanPin = newMemberPin.trim();

    if (!cleanName) {
      setAdminActionMessage("Entrez le nom du membre.");
      return;
    }
    if (!cleanPin) {
      setAdminActionMessage("Entrez le code du membre.");
      return;
    }

    const exists = members.some((member) => member.name.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      setAdminActionMessage("Ce membre existe déjà.");
      return;
    }

    try {
      await addDoc(collection(db, "members"), {
        name: cleanName,
        pin: cleanPin,
        createdAt: serverTimestamp(),
      });
      setNewMemberName("");
      setNewMemberPin("");
      setAdminActionMessage("Membre ajouté.");
    } catch {
      setAdminActionMessage("Erreur lors de l’ajout du membre.");
    }
  };

  const handleDeleteMember = async (memberId, name) => {
    const reserved = reservedNames.some((reservedName) => reservedName.toLowerCase() === name.toLowerCase());
    if (reserved) {
      setAdminActionMessage("Impossible de supprimer un membre qui a déjà réservé aujourd’hui.");
      return;
    }

    try {
      await deleteDoc(doc(db, "members", memberId));
      setAdminActionMessage("Membre supprimé.");
    } catch {
      setAdminActionMessage("Erreur lors de la suppression du membre.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-200 text-gray-900 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white/90 backdrop-blur rounded-3xl shadow-lg border border-slate-200 p-6 md:p-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold mt-1">CrossFit Reservation</h1>
              <p className="text-gray-600 mt-2">
                Choisissez votre nom, entrez votre code, puis réservez votre place.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAdminPanel((prev) => !prev)}
              className="px-5 py-3 rounded-2xl bg-black text-white font-semibold hover:opacity-90"
            >
              {showAdminPanel ? "Fermer admin" : "Admin"}
            </button>
          </div>
        </div>

        {showAdminPanel ? (
          <div className="bg-white/90 backdrop-blur rounded-3xl shadow-lg border border-slate-200 p-6 md:p-8">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-xl font-semibold">Admin</h3>
              <div className="flex items-center gap-2">
                {isAdmin ? (
                  <span className="text-sm px-3 py-1 rounded-full bg-emerald-100 text-emerald-700">
                    Connecté
                  </span>
                ) : null}
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200"
                  >
                    Logout
                  </button>
                ) : null}
              </div>
            </div>

            {!isAdmin ? (
              <form onSubmit={handleAdminLogin} className="mt-4 grid gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Mot de passe admin</label>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Entrez le mot de passe admin"
                    className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-2xl px-5 py-4 text-white font-semibold bg-gradient-to-r from-slate-900 to-slate-700 hover:opacity-95"
                >
                  Entrer comme admin
                </button>
              </form>
            ) : (
              <div className="mt-4 space-y-6">
                <div className="rounded-3xl border p-5 bg-gradient-to-br from-slate-100 via-white to-slate-200">
                  <h4 className="text-lg font-semibold uppercase tracking-wide text-gray-600">
                    Gestion des membres
                  </h4>

                  <form onSubmit={handleAddMember} className="grid md:grid-cols-[1.4fr_0.8fr_auto] gap-3 mt-4">
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="Prénom Nom"
                      className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300"
                    />
                    <input
                      type="text"
                      value={newMemberPin}
                      onChange={(e) => setNewMemberPin(e.target.value)}
                      placeholder="Code"
                      className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300"
                    />
                    <button
                      type="submit"
                      className="px-5 py-3 rounded-2xl bg-black text-white font-semibold hover:opacity-90"
                    >
                      + Ajouter
                    </button>
                  </form>

                  <div className="mt-5 space-y-3">
                    {membersLoading ? (
                      <p className="text-sm text-gray-500">Chargement des membres...</p>
                    ) : sortedMembers.length === 0 ? (
                      <p className="text-sm text-gray-500">Aucun membre.</p>
                    ) : (
                      sortedMembers.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between gap-3 rounded-2xl bg-white border px-4 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold shrink-0">
                              {makeAvatar(member.name)}
                            </div>
                            <span className="font-semibold truncate">{member.name}</span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 font-bold tracking-widest text-sm">
                              {member.pin}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(member.id, member.name)}
                              className="w-8 h-8 rounded-full text-gray-500 hover:bg-slate-100"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border p-5">
                  <h4 className="font-semibold mb-3">Ajouter une réservation</h4>
                  <form onSubmit={handleAdminAddReservation} className="grid gap-4">
                    <select
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300 bg-white"
                    >
                      <option value="">Choisissez un membre</option>
                      {sortedMembers.map((member) => (
                        <option key={member.id} value={member.name}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={adminSubmitting || membersLoading}
                      className={`w-full rounded-2xl px-5 py-4 text-white font-semibold ${
                        adminSubmitting || membersLoading
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-gradient-to-r from-slate-900 to-slate-700 hover:opacity-95"
                      }`}
                    >
                      {adminSubmitting ? "Ajout..." : "Ajouter réservation"}
                    </button>
                  </form>
                </div>

                <div className="rounded-3xl border p-5">
                  <h4 className="font-semibold mb-3">Supprimer une réservation</h4>
                  {sortedReservations.length === 0 ? (
                    <p className="text-sm text-gray-500">Aucune réservation à supprimer.</p>
                  ) : (
                    <div className="space-y-2">
                      {sortedReservations.map((reservation) => (
                        <div
                          key={reservation.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border p-3"
                        >
                          <span>{reservation.memberName}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteReservation(reservation.id)}
                            className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:opacity-90"
                          >
                            Supprimer
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {adminActionMessage ? (
              <div className="mt-4 rounded-2xl bg-sky-50 border border-sky-200 p-4 text-sm text-blue-800">
                {adminActionMessage}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="bg-white/90 backdrop-blur rounded-3xl shadow-lg border border-slate-200 p-6 md:p-8">
          {!todaySession ? (
            <div className="text-center py-12">
              <h2 className="text-2xl font-semibold">Pas de séance aujourd’hui</h2>
              <p className="text-gray-600 mt-3">
                Revenez le jour d’une séance pour faire votre réservation.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-sm uppercase tracking-wide text-gray-500">Séance du jour</p>
                  <h2 className="text-3xl md:text-4xl font-bold mt-2">{todaySession.dayLabel}</h2>
                  <p className="text-lg text-gray-800 mt-3 font-medium">{todaySession.time}</p>
                  <p className="text-sm text-gray-500 mt-3 capitalize">{todayLabel}</p>
                  <div className="inline-flex items-center mt-3 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-gray-700">
                    Réservation ouverte : {reservationWindow.label}
                  </div>
                </div>

                <div
                  className={`px-4 py-3 rounded-2xl text-sm font-semibold ${
                    isReservationOpen
                      ? isConfirmed
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {isReservationOpen
                    ? isConfirmed
                      ? "Séance confirmée"
                      : "En attente de 4 réservations"
                    : "Réservation fermée"}
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4 mt-6">
                <div className="rounded-2xl border border-slate-200 p-4 bg-white/70">
                  <p className="text-sm text-gray-500">Réservations confirmées</p>
                  <p className="text-3xl font-bold mt-2">{loading ? "..." : confirmedReservations.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 p-4 bg-white/70">
                  <p className="text-sm text-gray-500">Minimum</p>
                  <p className="text-3xl font-bold mt-2">{minRequired}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 p-4 bg-white/70">
                  <p className="text-sm text-gray-500">Places restantes</p>
                  <p className="text-3xl font-bold mt-2">{loading ? "..." : remaining}</p>
                </div>
              </div>

              <form onSubmit={handleReservation} className="mt-8 grid gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Membre</label>
                  <select
                    value={selectedName}
                    onChange={(e) => setSelectedName(e.target.value)}
                    disabled={membersLoading}
                    className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300 bg-white disabled:bg-gray-100"
                  >
                    <option value="">{membersLoading ? "Chargement des membres..." : "Choisissez votre nom"}</option>
                    {sortedMembers.map((member) => (
                      <option key={member.id} value={member.name}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Code</label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Entrez votre code"
                    className="w-full rounded-2xl border px-4 py-3 outline-none focus:ring-2 focus:ring-gray-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || loading || isReservationClosed || membersLoading}
                  className={`w-full rounded-2xl px-5 py-4 text-white font-semibold transition ${
                    submitting || loading || isReservationClosed || membersLoading
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-gradient-to-r from-slate-900 to-slate-700 hover:opacity-95"
                  }`}
                >
                  {loading || membersLoading
                    ? "Chargement..."
                    : submitting
                    ? "Réservation..."
                    : isReservationClosed
                    ? "Réservation fermée"
                    : isFull
                    ? "Rejoindre la liste d’attente"
                    : "Réserver"}
                </button>
              </form>

              {message ? (
                <div className="mt-4 rounded-2xl bg-sky-50 border border-sky-200 p-4 text-sm text-blue-800">
                  {message}
                </div>
              ) : null}

              <div className="mt-6 rounded-2xl bg-orange-50 border border-orange-200 p-4 text-sm text-amber-800 space-y-1">
                <p>Règle: si le nombre de réservations confirmées est inférieur à 4, la séance ne se confirme pas.</p>
                <p>Heures de réservation: du lundi au vendredi 08:00 - 18:00, samedi 08:00 - 11:30.</p>
              </div>

              <div className="mt-6 rounded-2xl border border-slate-200 p-4 bg-white/70">
                <h3 className="text-lg font-semibold">Noms réservés (maximum 15) au-delà, une liste d’attente sera mise en place</h3>
                {loading ? (
                  <p className="text-sm text-gray-500 mt-2">Chargement...</p>
                ) : confirmedReservations.length === 0 ? (
                  <p className="text-sm text-gray-500 mt-2">Aucune réservation pour le moment.</p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {confirmedReservations.map((reservation) => (
                      <span key={reservation.id} className="px-3 py-2 rounded-full bg-slate-100 text-sm">
                        {reservation.memberName}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {waitlist.length > 0 ? (
                <div className="mt-6 rounded-2xl border border-slate-200 p-4 bg-white/70">
                  <h3 className="text-lg font-semibold">Liste d’attente</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {waitlist.map((reservation) => (
                      <span key={reservation.id} className="px-3 py-2 rounded-full bg-amber-100 text-sm">
                        {reservation.memberName}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="bg-white/90 backdrop-blur rounded-3xl shadow-lg border border-slate-200 p-6">
          <h3 className="text-xl font-semibold">Programme hebdomadaire</h3>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 mt-4 text-sm">
            {sessions.map((session) => (
              <div key={session.dayLabel} className="rounded-2xl border border-slate-200 p-4 bg-white/70">
                <div className="font-semibold">{session.dayLabel}</div>
                <div className="text-gray-600 mt-1">{session.time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
