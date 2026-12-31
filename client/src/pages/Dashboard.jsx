import React, { useCallback, useEffect, useRef, useState } from "react";
import { HiSparkles } from "react-icons/hi";
import { FaGem } from "react-icons/fa";
import CreationItem from "../components/CreationItem";
import axios from "axios";
import { getErrorMessage } from "../lib/api";
import { Protect, useAuth } from "@clerk/clerk-react";
import toast from "react-hot-toast";

const PAGE_SIZE = 20;

// The last unfiltered first page, shown at once when coming back to the dashboard
// while a fresh copy loads. Kept in memory only, and only used for the same user.
let saved = null;

const Dashboard = () => {
  const { getToken, userId } = useAuth();
  const [initial] = useState(() => (saved?.userId === userId ? saved.data : null));
  const [creations, setCreations] = useState(initial?.creations ?? []);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [loading, setLoading] = useState(!initial);
  const [loadingMore, setLoadingMore] = useState(false);
  const [matches, setMatches] = useState(initial?.matches ?? 0);
  const [types, setTypes] = useState(initial?.types ?? []);
  const [type, setType] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const latestRequest = useRef(0);

  // Loads from the given offset; 0 replaces the list, anything else adds to it
  const loadCreations = useCallback(async (offset) => {
    const request = ++latestRequest.current;
    try {
      const token = await getToken();
      const { data } = await axios.get("/api/user/get-user-creations", {
        params: { limit: PAGE_SIZE, offset, type, search },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (request !== latestRequest.current) return; // a newer search has started

      setCreations((current) => {
        if (offset === 0) return data.creations;
        const known = new Set(current.map((item) => item.id));
        return [...current, ...data.creations.filter((item) => !known.has(item.id))];
      });
      setTotal(data.total);
      setMatches(data.matches);
      setTypes(data.types);
      if (offset === 0 && !type && !search) saved = { userId, data };
    } catch (error) {
      if (request === latestRequest.current) toast.error(getErrorMessage(error));
    }
    if (request === latestRequest.current) {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [getToken, userId, type, search]);

  useEffect(() => {
    loadCreations(0);
  }, [loadCreations]);

  // Wait for a pause in typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const deleteCreation = async (item) => {
    try {
      const token = await getToken();
      await axios.delete(`/api/user/creations/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      saved = null;
      setCreations((current) => current.filter((other) => other.id !== item.id));
      setTotal((count) => count - 1);
      setMatches((count) => count - 1);
      toast.success("Creation deleted");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const togglePublish = async (item) => {
    try {
      const token = await getToken();
      const { data } = await axios.patch(
        `/api/user/creations/${item.id}`,
        { publish: !item.publish },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      saved = null;
      setCreations((current) =>
        current.map((other) => (other.id === item.id ? { ...other, publish: data.publish } : other))
      );
      toast.success(data.publish ? "Shared to community" : "Removed from community");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 bg-gray-100 dark:bg-gray-900 lg:flex lg:flex-col">
      {/* Stats Cards */}
      <div className="flex shrink-0 justify-start gap-4 flex-wrap">
        {/* Total Creations card */}
        <div className="flex justify-between items-center w-full sm:w-72 p-4 px-6 bg-white rounded-xl border border-gray-200">
          <div>
            <p className="text-sm text-gray-500 text-bold ">
              Total Creations
            </p>
            <h2 className="text-lg font-semibold text-gray-800 ">
              {loading ? "…" : total}
            </h2>
          </div>
          <div className="bg-blue-500 p-2 rounded-full">
            <HiSparkles className="w-5 h-5 text-white" />
          </div>
        </div>

        {/* Active Plan card */}
        <div className="flex justify-between items-center w-full sm:w-72 p-4 px-6 bg-white rounded-xl border border-gray-200">
          <div>
            <p className="text-sm text-gray-500">
              Active Plan
            </p>
            <h2 className="text-xl font-semibold text-gray-800">
              <Protect plan="premium" fallback="Free">
                Premium
              </Protect>
            </h2>
          </div>
          <div className="bg-purple-500 p-2 rounded-full">
            <FaGem className="w-5 h-5 text-white" />
          </div>
        </div>
      </div>

      {/* Loader */}
      {loading ? (
        <div role="status" aria-label="Loading your creations" className="mt-6 space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-[74px] max-w-5xl animate-pulse rounded-lg border border-gray-700 bg-gray-800" />
          ))}
        </div>
      ) : (
        <>
          {/* Recent Creations */}
          <div className="space-y-3 lg:flex lg:min-h-64 lg:flex-1 lg:flex-col">
            <p className="mt-6 mb-4 short:mt-4 short:mb-2 text-white">Your Creations</p>
            <div className="flex max-w-5xl shrink-0 flex-wrap gap-3">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search your creations"
                aria-label="Search your creations"
                className="min-w-52 flex-1 rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-400 outline-none focus:border-blue-500"
              />
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                aria-label="Filter by type"
                className="rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              >
                <option value="">All types</option>
                {types.map((name) => (
                  <option key={name} value={name}>{name.replace(/[-_]/g, " ")}</option>
                ))}
              </select>
            </div>
            {/* On desktop only the list scrolls, so the search box stays in view */}
            <div className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {creations.length > 0 ? (
              creations.map((item) => (
                <CreationItem
                  key={item.id}
                  item={item}
                  onDelete={deleteCreation}
                  onPublish={togglePublish}
                />
              ))
            ) : (
              <p className="text-white">
                {type || search ? "No creations match your search." : "No creations yet."}
              </p>
            )}
            {creations.length < matches && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => {
                  setLoadingMore(true);
                  loadCreations(creations.length);
                }}
                className="cursor-pointer rounded-lg border border-gray-600 px-4 py-2 text-sm text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {loadingMore ? "Loading…" : `Load more (${matches - creations.length} left)`}
              </button>
            )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
