import { useState, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import useSWR, { mutate } from 'swr';
import { api } from '../lib/api';
import type { Project } from '../lib/api';
import { useAuth } from '../stores/auth';
import { EmptyState, Pagination } from '../components/ui';
import { ProjectCard } from './projects/ProjectCard';
import styles from './Projects.module.css';

const CreateProjectWizard = lazy(() => import('./projects/CreateProjectWizard'));

const PAGE_SIZE = 24;

export function Projects() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const hasToken = Boolean(token);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Debounced search -- updates SWR key after 300ms of inactivity
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 300);
  }, []);

  const handleGroupChange = useCallback((value: string) => {
    setGroupFilter(value);
    setCurrentPage(1);
  }, []);

  // Projects data -- compound key for per-view caching (server /projects routes require an API token)
  const swrKey = ['projects', debouncedSearch, groupFilter, currentPage];
  const { data, isLoading } = useSWR(
    hasToken ? swrKey : null,
    () => api.listProjects({
      limit: PAGE_SIZE,
      offset: (currentPage - 1) * PAGE_SIZE,
      name: debouncedSearch || undefined,
      group: groupFilter || undefined,
    }),
    {
      keepPreviousData: true,
      revalidateOnFocus: true,
      dedupingInterval: 5000,
    }
  );

  const projects = data?.projects ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Group names for filter dropdown + wizard autocomplete
  const { data: groupsData } = useSWR(hasToken ? 'project-groups' : null, () => api.getProjectGroups(), {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  const groupNames = groupsData?.groups ?? [];

  // Group projects for display
  const groupedProjects = useMemo(() => {
    if (!projects.length) return [];
    const groups = new Map<string, Project[]>();
    const ungrouped: Project[] = [];
    for (const p of projects) {
      if (p.project_group) {
        if (!groups.has(p.project_group)) groups.set(p.project_group, []);
        groups.get(p.project_group)!.push(p);
      } else {
        ungrouped.push(p);
      }
    }
    const result: { group: string | null; projects: Project[] }[] = [];
    for (const [name, projs] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      result.push({ group: name, projects: projs });
    }
    if (ungrouped.length > 0) {
      result.push({ group: null, projects: ungrouped });
    }
    return result;
  }, [projects]);

  const handleDelete = async (project: Project) => {
    if (!confirm(`Delete project "${project.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteProject(project.id);
      mutate((key) => Array.isArray(key) && key[0] === 'projects', undefined, { revalidate: true });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete project');
    }
  };

  const handleCreated = () => {
    mutate((key) => Array.isArray(key) && key[0] === 'projects', undefined, { revalidate: true });
    mutate('project-groups');
  };

  const showSkeleton = isLoading && !data;
  const showEmpty = !isLoading && data && projects.length === 0 && !debouncedSearch && !groupFilter;
  const showNoResults = !isLoading && data && projects.length === 0 && (!!debouncedSearch || !!groupFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <h1 className={styles.pageTitle}>Projects</h1>
          <p className={styles.pageSubtitle}>Manage your memory projects</p>
        </div>
        {hasToken && (
          <button className={styles.createBtn} onClick={() => setIsCreateOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Project
          </button>
        )}
      </div>

      {/* Search and filter toolbar */}
      {hasToken && (!showEmpty || showSkeleton) && (
        <div className={styles.toolbar}>
          <div className={styles.searchWrapper}>
            <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
          {groupNames.length > 0 && (
            <select
              className={styles.filterSelect}
              value={groupFilter}
              onChange={(e) => handleGroupChange(e.target.value)}
            >
              <option value="">All groups</option>
              {groupNames.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}
          {data && (
            <span className={styles.projectCount}>
              {total} project{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}

      {/* Content */}
      {!hasToken ? (
        <EmptyState
          icon={
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          }
          title="API token required"
          description="Projects and memories require an API token in addition to a browser session. Add an API token in Settings → API Token to view and manage projects."
          action={{
            label: 'Open Settings',
            onClick: () => navigate('/settings'),
          }}
        />
      ) : showSkeleton ? (
        <div className={styles.projectGrid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${styles.projectCard} ${styles.skeletonCard}`}>
              <div className={styles.skeletonLine} style={{ width: '60%', height: '1rem', marginBottom: '0.5rem' }} />
              <div className={styles.skeletonLine} style={{ width: '40%', height: '0.75rem', marginBottom: '1rem' }} />
              <div className={styles.skeletonLine} style={{ width: '80%', height: '0.75rem' }} />
            </div>
          ))}
        </div>
      ) : showEmpty ? (
        <EmptyState
          icon={
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          }
          title="No projects yet"
          description="Create your first project to start organising memories"
          action={{
            label: 'Create Project',
            onClick: () => setIsCreateOpen(true),
          }}
        />
      ) : showNoResults ? (
        <div className={styles.noResults}>
          <p>No projects match your search.</p>
          <button
            className={styles.clearFilters}
            onClick={() => {
              setSearchQuery('');
              setDebouncedSearch('');
              setGroupFilter('');
              setCurrentPage(1);
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div>
          {groupedProjects.map(({ group, projects: groupProjects }) => (
            <div key={group ?? '__ungrouped'} className={styles.groupSection}>
              {group && <h2 className={styles.groupHeader}>{group}</h2>}
              {!group && groupedProjects.length > 1 && <h2 className={styles.groupHeader}>Ungrouped</h2>}
              <div className={styles.projectGrid}>
                {groupProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          ))}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {/* Lazy-loaded create wizard */}
      {isCreateOpen && (
        <Suspense fallback={null}>
          <CreateProjectWizard
            isOpen={isCreateOpen}
            onClose={() => setIsCreateOpen(false)}
            onCreated={handleCreated}
            groupNames={groupNames}
          />
        </Suspense>
      )}
    </motion.div>
  );
}
