import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { CreateMatchStudioModal } from '../../components/matches/CreateMatchStudioModal.js';
import { Swords } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { EmptyState } from '../../components/ui/States.js';

export const NewMatchPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState<any[]>([]);

  useEffect(() => {
    api
      .get('/matches/teams')
      .then((res) => {
        if (res.data.success) setTeams(res.data.data || []);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-safe-nav">
      <PageHeader
        kicker="MULTI-SPORT MATCH STUDIO"
        kickerIcon={<Swords className="w-4 h-4" />}
        title="Host & Configure Official Match"
        subtitle="Select sport, verify squads & lineups, lock competition rules, and start live scoring."
        backTo="/matches"
        backLabel="Back to Match Hub"
      />

      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6">
        {!isAuthenticated ? (
          <EmptyState
            title="Log In to Host Matches"
            description="Sign in to create official or tournament matches and manage team lineups."
            action={
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="touch-target px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black"
              >
                Log In
              </button>
            }
          />
        ) : (
          <CreateMatchStudioModal
            isOpen
            asPage
            onClose={() => navigate('/matches')}
            onCreated={() => {}}
            onOpenCreateTeam={(sport) => navigate(`/matches?create=team&sport=${encodeURIComponent(sport)}`)}
            teams={teams}
          />
        )}
      </div>
    </div>
  );
};
