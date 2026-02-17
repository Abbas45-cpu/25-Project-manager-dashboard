/* ==========================================
   PROJECT MANAGER DASHBOARD - MAIN SCRIPT
   ES6+ Classes with localStorage persistence
   ========================================== */

// ===== STORAGE MANAGER =====
// Handles all localStorage operations
class StorageManager {
    constructor() {
        this.storageKey = 'projectManagerData';
        this.initializeStorage();
    }

    initializeStorage() {
        if (!localStorage.getItem(this.storageKey)) {
            const initialData = {
                projects: this.getDefaultProjects(),
                tasks: [],
                settings: {
                    theme: 'light'
                }
            };
            localStorage.setItem(this.storageKey, JSON.stringify(initialData));
        }
    }

    getDefaultProjects() {
        return [
            {
                id: this.generateId(),
                name: 'Mobile App Redesign',
                description: 'Redesign mobile app UI/UX',
                status: 'Active',
                priority: 'High',
                deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
                progress: 65
            },
            {
                id: this.generateId(),
                name: 'API Integration',
                description: 'Integrate third-party APIs',
                status: 'In Progress',
                priority: 'Medium',
                deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                createdAt: new Date().toISOString(),
                progress: 40
            }
        ];
    }

    generateId() {
        return `id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    getData() {
        const data = localStorage.getItem(this.storageKey);
        return data ? JSON.parse(data) : this.initializeStorage();
    }

    saveData(data) {
        localStorage.setItem(this.storageKey, JSON.stringify(data));
    }

    getProjects() {
        return this.getData().projects || [];
    }

    getTasks() {
        return this.getData().tasks || [];
    }

    saveProjects(projects) {
        const data = this.getData();
        data.projects = projects;
        this.saveData(data);
    }

    saveTasks(tasks) {
        const data = this.getData();
        data.tasks = tasks;
        this.saveData(data);
    }

    getTheme() {
        return this.getData().settings?.theme || 'light';
    }

    setTheme(theme) {
        const data = this.getData();
        data.settings = data.settings || {};
        data.settings.theme = theme;
        this.saveData(data);
    }
}

// ===== PROJECT MANAGER =====
// Handles project CRUD operations
class ProjectManager {
    constructor(storage) {
        this.storage = storage;
        this.projects = storage.getProjects();
    }

    createProject(projectData) {
        const newProject = {
            id: this.storage.generateId(),
            ...projectData,
            createdAt: new Date().toISOString(),
            progress: 0
        };
        this.projects.push(newProject);
        this.storage.saveProjects(this.projects);
        return newProject;
    }

    getProject(id) {
        return this.projects.find(p => p.id === id);
    }

    getAllProjects() {
        return this.projects;
    }

    updateProject(id, updates) {
        const project = this.getProject(id);
        if (project) {
            Object.assign(project, updates);
            this.storage.saveProjects(this.projects);
        }
        return project;
    }

    deleteProject(id) {
        this.projects = this.projects.filter(p => p.id !== id);
        this.storage.saveProjects(this.projects);
        // Also delete associated tasks
        taskManager.deleteTasksByProject(id);
    }

    updateProjectProgress(projectId, taskManager) {
        const project = this.getProject(projectId);
        if (project) {
            const projectTasks = taskManager.getTasksByProject(projectId);
            if (projectTasks.length === 0) {
                project.progress = 0;
            } else {
                const completed = projectTasks.filter(t => t.status === 'Done').length;
                project.progress = Math.round((completed / projectTasks.length) * 100);
            }
            this.storage.saveProjects(this.projects);
        }
    }

    getProjectStats() {
        const total = this.projects.length;
        const active = this.projects.filter(p => p.status === 'Active').length;
        const completed = this.projects.filter(p => p.status === 'Completed').length;
        return { total, active, completed };
    }
}

// ===== TASK MANAGER =====
// Handles task CRUD operations
class TaskManager {
    constructor(storage) {
        this.storage = storage;
        this.tasks = storage.getTasks();
    }

    createTask(taskData) {
        const newTask = {
            id: this.storage.generateId(),
            ...taskData,
            createdAt: new Date().toISOString(),
            status: taskData.status || 'To Do'
        };
        this.tasks.push(newTask);
        this.storage.saveTasks(this.tasks);
        return newTask;
    }

    getTask(id) {
        return this.tasks.find(t => t.id === id);
    }

    getTasksByProject(projectId) {
        return this.tasks.filter(t => t.projectId === projectId);
    }

    getAllTasks() {
        return this.tasks;
    }

    updateTask(id, updates) {
        const task = this.getTask(id);
        if (task) {
            Object.assign(task, updates);
            this.storage.saveTasks(this.tasks);
        }
        return task;
    }

    updateTaskStatus(id, status) {
        return this.updateTask(id, { status, updatedAt: new Date().toISOString() });
    }

    deleteTask(id) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.storage.saveTasks(this.tasks);
    }

    deleteTasksByProject(projectId) {
        this.tasks = this.tasks.filter(t => t.projectId !== projectId);
        this.storage.saveTasks(this.tasks);
    }

    getTaskStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.status === 'Done').length;
        const overdue = this.tasks.filter(t => {
            return t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Done';
        }).length;
        const pending = this.tasks.filter(t => t.status !== 'Done').length;
        return { total, completed, overdue, pending };
    }
}

// ===== KANBAN MANAGER =====
// Handles kanban board operations
class KanbanManager {
    constructor(taskManager) {
        this.taskManager = taskManager;
    }

    getTasksByStatus(status) {
        return this.taskManager.getAllTasks().filter(t => t.status === status);
    }

    getKanbanColumns() {
        return {
            'To Do': this.getTasksByStatus('To Do'),
            'In Progress': this.getTasksByStatus('In Progress'),
            'Done': this.getTasksByStatus('Done')
        };
    }

    moveTask(taskId, newStatus, projectId = null) {
        const task = this.taskManager.getTask(taskId);
        if (task) {
            task.status = newStatus;
            if (projectId) {
                // Update project progress
                projectManager.updateProjectProgress(projectId, this.taskManager);
            }
            this.taskManager.updateTask(taskId, { status: newStatus });
        }
    }
}

// ===== ANALYTICS MANAGER =====
// Handles analytics and statistics
class AnalyticsManager {
    constructor(projectManager, taskManager) {
        this.projectManager = projectManager;
        this.taskManager = taskManager;
    }

    getTaskDistribution() {
        const tasks = this.taskManager.getAllTasks();
        return {
            labels: ['To Do', 'In Progress', 'Done'],
            data: [
                tasks.filter(t => t.status === 'To Do').length,
                tasks.filter(t => t.status === 'In Progress').length,
                tasks.filter(t => t.status === 'Done').length
            ]
        };
    }

    getProjectStats() {
        const projects = this.projectManager.getAllProjects();
        return {
            labels: ['Active', 'On Hold', 'Completed'],
            data: [
                projects.filter(p => p.status === 'Active').length,
                projects.filter(p => p.status === 'On Hold').length,
                projects.filter(p => p.status === 'Completed').length
            ]
        };
    }

    getPriorityDistribution() {
        const tasks = this.taskManager.getAllTasks();
        return {
            labels: ['Low', 'Medium', 'High'],
            data: [
                tasks.filter(t => t.priority === 'Low').length,
                tasks.filter(t => t.priority === 'Medium').length,
                tasks.filter(t => t.priority === 'High').length
            ]
        };
    }

    getWeeklyProductivity() {
        const tasks = this.taskManager.getAllTasks();
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const data = days.map(day => {
            const completed = tasks.filter(t => {
                if (!t.updatedAt || t.status !== 'Done') return false;
                const taskDay = new Date(t.updatedAt).toLocaleDateString('en-US', { weekday: 'short' });
                return taskDay === day;
            }).length;
            return completed;
        });
        return { labels: days, data };
    }

    getProjectCompletionTrend() {
        const projects = this.projectManager.getAllProjects();
        const trends = projects.map(p => p.progress || 0).sort((a, b) => a - b);
        return {
            labels: projects.map((p, i) => `Project ${i + 1}`),
            data: trends
        };
    }

    getDashboardMetrics() {
        const projectStats = this.projectManager.getProjectStats();
        const taskStats = this.taskManager.getTaskStats();
        return {
            totalProjects: projectStats.total,
            activeProjects: projectStats.active,
            completedProjects: projectStats.completed,
            totalTasks: taskStats.total,
            completedTasks: taskStats.completed,
            pendingTasks: taskStats.pending,
            overdueTasks: taskStats.overdue
        };
    }
}

// ===== UI CONTROLLER =====
// Handles all UI updates and interactions
class UIController {
    constructor(projectManager, taskManager, kanbanManager, analyticsManager, storage) {
        this.projectManager = projectManager;
        this.taskManager = taskManager;
        this.kanbanManager = kanbanManager;
        this.analyticsManager = analyticsManager;
        this.storage = storage;
        this.currentView = 'dashboard';
        this.currentProjectId = null;
        this.charts = {};
        this.initializeEventListeners();
        this.setupTheme();
        this.updateClock();
    }

    initializeEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => this.handleNavigation(e));
        });

        // Sidebar toggle
        const toggleBtn = document.getElementById('toggleSidebar');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => this.toggleSidebar());
        }

        // Search
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearch(e));
        }

        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Project modal
        const projectForm = document.getElementById('projectForm');
        if (projectForm) {
            projectForm.addEventListener('submit', (e) => this.handleProjectFormSubmit(e));
        }

        // Task modal
        const taskForm = document.getElementById('taskForm');
        if (taskForm) {
            taskForm.addEventListener('submit', (e) => this.handleTaskFormSubmit(e));
        }

        // Modal close buttons
        this.setupModalCloseHandlers();

        // Confirmation dialog
        this.setupConfirmationHandlers();
    }

    setupModalCloseHandlers() {
        document.getElementById('closeProjectModal')?.addEventListener('click', () => this.closeModal('projectModal'));
        document.getElementById('cancelProject')?.addEventListener('click', () => this.closeModal('projectModal'));
        document.getElementById('closeTaskModal')?.addEventListener('click', () => this.closeModal('taskModal'));
        document.getElementById('cancelTask')?.addEventListener('click', () => this.closeModal('taskModal'));
    }

    setupConfirmationHandlers() {
        let confirmCallback = null;
        
        document.getElementById('confirmAction')?.addEventListener('click', () => {
            if (confirmCallback) {
                confirmCallback();
                confirmCallback = null;
            }
            this.closeModal('confirmModal');
        });

        document.getElementById('closeConfirmModal')?.addEventListener('click', () => this.closeModal('confirmModal'));
        document.getElementById('cancelConfirm')?.addEventListener('click', () => this.closeModal('confirmModal'));

        this.confirmCallback = (callback) => {
            confirmCallback = callback;
        };
    }

    handleNavigation(e) {
        e.preventDefault();
        const view = e.currentTarget.dataset.view;
        
        // Update active nav
        document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
        e.currentTarget.classList.add('active');

        this.currentView = view;
        this.renderView(view);
    }

    renderView(view) {
        const contentArea = document.getElementById('contentArea');
        
        switch(view) {
            case 'dashboard':
                this.renderDashboard();
                break;
            case 'projects':
                this.renderProjectsView();
                break;
            case 'kanban':
                this.renderKanbanView();
                break;
            case 'calendar':
                this.renderCalendarView();
                break;
            case 'settings':
                this.renderSettingsView();
                break;
            default:
                this.renderDashboard();
        }
    }

    renderDashboard() {
        const metrics = this.analyticsManager.getDashboardMetrics();
        const contentArea = document.getElementById('contentArea');
        
        contentArea.innerHTML = `
            <div class="section-header">
                <h2>Dashboard</h2>
            </div>

            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-icon primary">
                        <i class="fas fa-folder"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.totalProjects}">0</h3>
                        <p>Total Projects</p>
                    </div>
                </div>

                <div class="stat-card">
                    <div class="stat-icon success">
                        <i class="fas fa-play-circle"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.activeProjects}">0</h3>
                        <p>Active Projects</p>
                    </div>
                </div>

                <div class="stat-card">
                    <div class="stat-icon info">
                        <i class="fas fa-check-circle"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.completedProjects}">0</h3>
                        <p>Completed Projects</p>
                    </div>
                </div>

                <div class="stat-card">
                    <div class="stat-icon warning">
                        <i class="fas fa-tasks"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.totalTasks}">0</h3>
                        <p>Total Tasks</p>
                    </div>
                </div>

                <div class="stat-card">
                    <div class="stat-icon success">
                        <i class="fas fa-flag-checkered"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.completedTasks}">0</h3>
                        <p>Completed Tasks</p>
                    </div>
                </div>

                <div class="stat-card">
                    <div class="stat-icon danger">
                        <i class="fas fa-exclamation-circle"></i>
                    </div>
                    <div class="stat-details">
                        <h3 data-count="${metrics.overdueTasks}">0</h3>
                        <p>Overdue Tasks</p>
                    </div>
                </div>
            </div>

            <div class="charts-grid">
                <div class="chart-card">
                    <h3>Task Distribution</h3>
                    <canvas id="taskDistributionChart"></canvas>
                </div>
                <div class="chart-card">
                    <h3>Project Status</h3>
                    <canvas id="projectStatusChart"></canvas>
                </div>
                <div class="chart-card">
                    <h3>Priority Distribution</h3>
                    <canvas id="priorityChart"></canvas>
                </div>
                <div class="chart-card">
                    <h3>Weekly Productivity</h3>
                    <canvas id="weeklyChart"></canvas>
                </div>
            </div>
        `;

        // Animate counters
        this.animateCounters();

        // Initialize charts
        setTimeout(() => this.initializeCharts(), 100);
    }

    animateCounters() {
        const counters = document.querySelectorAll('[data-count]');
        counters.forEach(counter => {
            const target = parseInt(counter.dataset.count);
            let current = 0;
            const increment = Math.max(1, Math.floor(target / 20));
            const interval = setInterval(() => {
                if (current < target) {
                    current += increment;
                    if (current > target) current = target;
                    counter.textContent = current;
                } else {
                    clearInterval(interval);
                }
            }, 50);
        });
    }

    initializeCharts() {
        // Destroy existing charts
        Object.values(this.charts).forEach(chart => {
            if (chart) chart.destroy();
        });
        this.charts = {};

        // Task Distribution Chart
        const taskDistCtx = document.getElementById('taskDistributionChart');
        if (taskDistCtx) {
            const taskDist = this.analyticsManager.getTaskDistribution();
            this.charts.taskDist = new Chart(taskDistCtx, {
                type: 'doughnut',
                data: {
                    labels: taskDist.labels,
                    datasets: [{
                        data: taskDist.data,
                        backgroundColor: ['#667eea', '#764ba2', '#10b981'],
                        borderColor: 'var(--bg-secondary)',
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }

        // Project Status Chart
        const projectStatusCtx = document.getElementById('projectStatusChart');
        if (projectStatusCtx) {
            const projectStats = this.analyticsManager.getProjectStats();
            this.charts.projectStatus = new Chart(projectStatusCtx, {
                type: 'pie',
                data: {
                    labels: projectStats.labels,
                    datasets: [{
                        data: projectStats.data,
                        backgroundColor: ['#10b981', '#f59e0b', '#3b82f6'],
                        borderColor: 'var(--bg-secondary)',
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }

        // Priority Distribution Chart
        const priorityCtx = document.getElementById('priorityChart');
        if (priorityCtx) {
            const priority = this.analyticsManager.getPriorityDistribution();
            this.charts.priority = new Chart(priorityCtx, {
                type: 'bar',
                data: {
                    labels: priority.labels,
                    datasets: [{
                        label: 'Number of Tasks',
                        data: priority.data,
                        backgroundColor: ['#667eea', '#f59e0b', '#ef4444'],
                        borderRadius: 8,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    indexAxis: 'y',
                    plugins: {
                        legend: {
                            display: true
                        }
                    }
                }
            });
        }

        // Weekly Productivity Chart
        const weeklyCtx = document.getElementById('weeklyChart');
        if (weeklyCtx) {
            const weekly = this.analyticsManager.getWeeklyProductivity();
            this.charts.weekly = new Chart(weeklyCtx, {
                type: 'line',
                data: {
                    labels: weekly.labels,
                    datasets: [{
                        label: 'Completed Tasks',
                        data: weekly.data,
                        borderColor: '#667eea',
                        backgroundColor: 'rgba(102, 126, 234, 0.1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#667eea',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            display: true
                        }
                    }
                }
            });
        }
    }

    renderProjectsView() {
        const projects = this.projectManager.getAllProjects();
        const contentArea = document.getElementById('contentArea');

        contentArea.innerHTML = `
            <div class="section-header">
                <h2>Projects</h2>
                <button class="btn btn-primary" id="createProjectBtn">
                    <i class="fas fa-plus"></i> New Project
                </button>
            </div>
            <div class="projects-grid" id="projectsGrid">
                ${projects.map(project => this.createProjectCardHTML(project)).join('')}
            </div>
        `;

        // Add event listeners
        document.getElementById('createProjectBtn')?.addEventListener('click', () => this.openProjectModal());

        // Add project card event listeners
        document.querySelectorAll('.project-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (!e.target.closest('.icon-btn')) {
                    this.openProjectDetail(card.dataset.projectId);
                }
            });
        });

        // Add action buttons listeners
        document.querySelectorAll('.edit-project-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openProjectModal(btn.dataset.projectId);
            });
        });

        document.querySelectorAll('.delete-project-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.confirmDelete(() => this.deleteProject(btn.dataset.projectId), 'project');
            });
        });
    }

    createProjectCardHTML(project) {
        const tasksInProject = this.taskManager.getTasksByProject(project.id);
        const statusClass = project.status.toLowerCase().replace(' ', '-');
        const priorityClass = project.priority.toLowerCase();

        return `
            <div class="project-card" data-project-id="${project.id}">
                <div class="project-header">
                    <div>
                        <div class="project-title">${project.name}</div>
                        <div>
                            <span class="badge-status ${statusClass}">${project.status}</span>
                            <span class="priority-badge ${priorityClass}">${project.priority}</span>
                        </div>
                    </div>
                    <div class="project-actions">
                        <button class="icon-btn edit-project-btn" data-project-id="${project.id}" title="Edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="icon-btn delete-project-btn" data-project-id="${project.id}" title="Delete">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <p style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 10px;">
                    ${project.description || 'No description'}
                </p>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${project.progress || 0}%"></div>
                </div>
                <div class="project-meta">
                    <span><i class="fas fa-tasks"></i> ${tasksInProject.length} tasks</span>
                    <span><i class="fas fa-calendar"></i> ${this.formatDate(project.deadline)}</span>
                    <span><i class="fas fa-chart-pie"></i> ${project.progress || 0}%</span>
                </div>
            </div>
        `;
    }

    openProjectDetail(projectId) {
        this.currentProjectId = projectId;
        const project = this.projectManager.getProject(projectId);
        const contentArea = document.getElementById('contentArea');
        const tasks = this.taskManager.getTasksByProject(projectId);

        contentArea.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>${project.name}</h2>
                    <p style="color: var(--text-secondary); margin-top: 5px;">${project.description}</p>
                </div>
                <button class="btn btn-primary" id="addTaskBtn">
                    <i class="fas fa-plus"></i> Add Task
                </button>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px; margin-bottom: 30px;">
                <div class="stat-card">
                    <div class="stat-icon primary"><i class="fas fa-tasks"></i></div>
                    <div class="stat-details">
                        <h3>${tasks.length}</h3>
                        <p>Total Tasks</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon success"><i class="fas fa-check"></i></div>
                    <div class="stat-details">
                        <h3>${tasks.filter(t => t.status === 'Done').length}</h3>
                        <p>Completed</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon warning"><i class="fas fa-hourglass"></i></div>
                    <div class="stat-details">
                        <h3>${project.progress || 0}%</h3>
                        <p>Progress</p>
                    </div>
                </div>
            </div>

            <div class="chart-card" style="margin-bottom: 30px;">
                <h3>Project Progress</h3>
                <div class="progress-bar" style="height: 30px;">
                    <div class="progress-fill" style="width: ${project.progress || 0}%; border-radius: 10px;"></div>
                </div>
                <p style="text-align: center; margin-top: 15px; font-weight: 600;">${project.progress || 0}% Complete</p>
            </div>

            <div>
                <h3 style="margin-bottom: 15px;">Tasks</h3>
                <div id="projectTasksList" style="display: grid; gap: 10px;">
                    ${tasks.length === 0 ? '<p style="color: var(--text-secondary);">No tasks yet. Create one to get started!</p>' : ''}
                    ${tasks.map(task => this.createTaskItemHTML(task)).join('')}
                </div>
            </div>

            <button class="btn btn-secondary" style="margin-top: 30px;" id="backToProjects">
                <i class="fas fa-arrow-left"></i> Back to Projects
            </button>
        `;

        document.getElementById('addTaskBtn')?.addEventListener('click', () => {
            this.openTaskModal(projectId);
        });

        document.getElementById('backToProjects')?.addEventListener('click', () => {
            this.renderProjectsView();
        });

        // Add event listeners for task items
        this.attachTaskItemListeners();
    }

    createTaskItemHTML(task) {
        const priorityClass = task.priority.toLowerCase();
        const statusClass = task.status.toLowerCase().replace(' ', '-');
        const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'Done';

        return `
            <div class="task-card" data-task-id="${task.id}">
                <div class="task-card-header">
                    <div>
                        <div class="task-card-title">${task.name}</div>
                        <p style="font-size: 0.85rem; color: var(--text-secondary);">${task.description || ''}</p>
                    </div>
                    <div class="project-actions">
                        <button class="icon-btn edit-task-btn" data-task-id="${task.id}" title="Edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="icon-btn delete-task-btn" data-task-id="${task.id}" title="Delete">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="task-card-meta">
                    <span class="badge-status ${statusClass}">${task.status}</span>
                    <span class="priority-badge ${priorityClass}">${task.priority}</span>
                    ${isOverdue ? '<span style="background: #fee2e2; color: #991b1b; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 600;">OVERDUE</span>' : ''}
                    ${task.assignee ? `<span style="color: var(--text-secondary);">👤 ${task.assignee}</span>` : ''}
                    ${task.dueDate ? `<span style="color: var(--text-secondary);"><i class="fas fa-calendar"></i> ${this.formatDate(task.dueDate)}</span>` : ''}
                </div>
            </div>
        `;
    }

    attachTaskItemListeners() {
        document.querySelectorAll('.edit-task-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openTaskModal(this.currentProjectId, btn.dataset.taskId);
            });
        });

        document.querySelectorAll('.delete-task-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.confirmDelete(() => this.deleteTask(btn.dataset.taskId), 'task');
            });
        });
    }

    renderKanbanView() {
        const contentArea = document.getElementById('contentArea');
        const columns = this.kanbanManager.getKanbanColumns();

        contentArea.innerHTML = `
            <div class="section-header">
                <h2>Kanban Board</h2>
            </div>
            <div class="kanban-board">
                ${Object.entries(columns).map(([status, tasks]) => `
                    <div class="kanban-column" data-status="${status}">
                        <div class="kanban-header">
                            <h3>${this.getStatusIcon(status)} ${status}</h3>
                            <span class="task-count">${tasks.length}</span>
                        </div>
                        <div class="kanban-tasks" data-status="${status}">
                            ${tasks.map(task => this.createKanbanCardHTML(task)).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

        // Setup drag and drop
        this.setupDragAndDrop();
    }

    getStatusIcon(status) {
        const icons = {
            'To Do': '<i class="fas fa-circle"></i>',
            'In Progress': '<i class="fas fa-spinner"></i>',
            'Done': '<i class="fas fa-check-circle"></i>'
        };
        return icons[status] || '';
    }

    createKanbanCardHTML(task) {
        const project = this.projectManager.getProject(task.projectId);
        const priorityClass = task.priority.toLowerCase();

        return `
            <div class="task-card" draggable="true" data-task-id="${task.id}">
                <div class="task-card-header">
                    <div style="flex: 1;">
                        <div class="task-card-title">${task.name}</div>
                        ${project ? `<p style="font-size: 0.8rem; color: var(--text-secondary);">📁 ${project.name}</p>` : ''}
                    </div>
                </div>
                <div class="task-card-meta">
                    <span class="priority-badge ${priorityClass}">${task.priority}</span>
                    ${task.assignee ? `<span style="font-size: 0.8rem;">👤 ${task.assignee}</span>` : ''}
                    ${task.dueDate ? `<span style="font-size: 0.8rem;"><i class="fas fa-calendar"></i> ${this.formatDate(task.dueDate)}</span>` : ''}
                </div>
            </div>
        `;
    }

    setupDragAndDrop() {
        const tasks = document.querySelectorAll('.kanban-tasks .task-card');
        const columns = document.querySelectorAll('.kanban-tasks');

        tasks.forEach(task => {
            task.addEventListener('dragstart', (e) => {
                e.target.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('taskId', e.target.dataset.taskId);
            });

            task.addEventListener('dragend', (e) => {
                e.target.classList.remove('dragging');
            });
        });

        columns.forEach(column => {
            column.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                column.style.opacity = '0.8';
            });

            column.addEventListener('dragleave', (e) => {
                column.style.opacity = '1';
            });

            column.addEventListener('drop', (e) => {
                e.preventDefault();
                column.style.opacity = '1';
                const taskId = e.dataTransfer.getData('taskId');
                const newStatus = column.dataset.status;
                this.kanbanManager.moveTask(taskId, newStatus);
                this.renderKanbanView();
                this.showToast(`Task moved to ${newStatus}`);
            });
        });
    }

    renderCalendarView() {
        const contentArea = document.getElementById('contentArea');
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        contentArea.innerHTML = `
            <div class="section-header">
                <h2>Calendar</h2>
            </div>
            <div class="calendar-container">
                <div class="calendar-header">
                    <h3 id="calendarTitle">${new Date(year, month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
                    <div class="calendar-nav">
                        <button class="btn btn-secondary" id="prevMonth"><i class="fas fa-chevron-left"></i></button>
                        <button class="btn btn-secondary" id="nextMonth"><i class="fas fa-chevron-right"></i></button>
                    </div>
                </div>
                <div class="calendar-grid" id="calendarGrid">
                </div>
            </div>
        `;

        this.renderCalendarGrid(year, month);

        document.getElementById('prevMonth')?.addEventListener('click', () => {
            const currentTitle = document.getElementById('calendarTitle').textContent;
            const [monthName] = currentTitle.split(' ');
            const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                          'July', 'August', 'September', 'October', 'November', 'December'];
            let newMonth = months.indexOf(monthName) - 1;
            let newYear = year;
            if (newMonth < 0) {
                newMonth = 11;
                newYear--;
            }
            this.renderCalendarGrid(newYear, newMonth);
        });

        document.getElementById('nextMonth')?.addEventListener('click', () => {
            const currentTitle = document.getElementById('calendarTitle').textContent;
            const [monthName] = currentTitle.split(' ');
            const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                          'July', 'August', 'September', 'October', 'November', 'December'];
            let newMonth = months.indexOf(monthName) + 1;
            let newYear = year;
            if (newMonth > 11) {
                newMonth = 0;
                newYear++;
            }
            this.renderCalendarGrid(newYear, newMonth);
        });
    }

    renderCalendarGrid(year, month) {
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        const tasks = this.taskManager.getAllTasks();

        const calendarGrid = document.getElementById('calendarGrid');
        const calendarTitle = document.getElementById('calendarTitle');
        
        calendarTitle.textContent = new Date(year, month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

        let html = '';

        // Day headers
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayNames.forEach(day => {
            html += `<div class="calendar-day-header">${day}</div>`;
        });

        // Previous month days
        for (let i = firstDay - 1; i >= 0; i--) {
            html += `<div class="calendar-day other-month">${daysInPrevMonth - i}</div>`;
        }

        // Current month days
        const today = new Date();
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = date.toISOString().split('T')[0];
            const dayTasks = tasks.filter(t => t.dueDate === dateStr);
            const isToday = date.toDateString() === today.toDateString();

            html += `<div class="calendar-day ${isToday ? 'today' : ''} ${dayTasks.length > 0 ? 'has-tasks' : ''}" 
                        data-date="${dateStr}" title="${dayTasks.length} task(s)">${day}</div>`;
        }

        // Next month days
        const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
        for (let day = 1; day <= totalCells - firstDay - daysInMonth; day++) {
            html += `<div class="calendar-day other-month">${day}</div>`;
        }

        calendarGrid.innerHTML = html;

        // Add click listeners
        document.querySelectorAll('[data-date]').forEach(dayEl => {
            dayEl.addEventListener('click', () => {
                const date = dayEl.dataset.date;
                const dayTasks = tasks.filter(t => t.dueDate === date);
                if (dayTasks.length > 0) {
                    this.showTasksForDate(date, dayTasks);
                }
            });
        });
    }

    showTasksForDate(date, tasks) {
        const contentArea = document.getElementById('contentArea');
        const formattedDate = new Date(date).toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });

        contentArea.innerHTML = `
            <div style="max-width: 600px; margin: 0 auto;">
                <h2>${formattedDate}</h2>
                <div style="margin-top: 20px; display: grid; gap: 15px;">
                    ${tasks.map(task => {
                        const project = this.projectManager.getProject(task.projectId);
                        const priorityClass = task.priority.toLowerCase();
                        return `
                            <div class="task-card">
                                <div class="task-card-header">
                                    <div style="flex: 1;">
                                        <div class="task-card-title">${task.name}</div>
                                        ${project ? `<p style="font-size: 0.8rem; color: var(--text-secondary);">📁 ${project.name}</p>` : ''}
                                    </div>
                                </div>
                                <div class="task-card-meta">
                                    <span class="badge-status">${task.status}</span>
                                    <span class="priority-badge ${priorityClass}">${task.priority}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
                <button class="btn btn-secondary" style="margin-top: 30px;" id="backToCalendar">
                    <i class="fas fa-arrow-left"></i> Back to Calendar
                </button>
            </div>
        `;

        document.getElementById('backToCalendar')?.addEventListener('click', () => {
            this.renderCalendarView();
        });
    }

    renderSettingsView() {
        const contentArea = document.getElementById('contentArea');
        contentArea.innerHTML = `
            <div class="section-header">
                <h2>Settings</h2>
            </div>

            <div style="max-width: 600px;">
                <div class="chart-card">
                    <h3>Display Settings</h3>
                    <div class="form-group">
                        <label>Theme</label>
                        <select id="themeSelect">
                            <option value="light" ${this.storage.getTheme() === 'light' ? 'selected' : ''}>Light Mode</option>
                            <option value="dark" ${this.storage.getTheme() === 'dark' ? 'selected' : ''}>Dark Mode</option>
                        </select>
                    </div>
                </div>

                <div class="chart-card" style="margin-top: 20px;">
                    <h3>Data Management</h3>
                    <button class="btn btn-secondary" id="exportDataBtn">
                        <i class="fas fa-download"></i> Export Data
                    </button>
                    <button class="btn btn-secondary" style="margin-left: 10px;" id="clearDataBtn">
                        <i class="fas fa-trash"></i> Clear All Data
                    </button>
                </div>
            </div>
        `;

        document.getElementById('themeSelect')?.addEventListener('change', (e) => {
            this.storage.setTheme(e.target.value);
            document.documentElement.setAttribute('data-theme', e.target.value);
            this.showToast('Theme updated');
        });

        document.getElementById('exportDataBtn')?.addEventListener('click', () => {
            const data = this.storage.getData();
            const json = JSON.stringify(data, null, 2);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'project-manager-data.json';
            a.click();
            this.showToast('Data exported successfully');
        });

        document.getElementById('clearDataBtn')?.addEventListener('click', () => {
            this.confirmDelete(() => {
                localStorage.removeItem(this.storage.storageKey);
                this.storage.initializeStorage();
                this.projectManager.projects = this.storage.getProjects();
                this.taskManager.tasks = this.storage.getTasks();
                this.showToast('All data cleared');
                this.renderProjectsView();
            }, 'all data');
        });
    }

    openProjectModal(projectId = null) {
        const modal = document.getElementById('projectModal');
        const form = document.getElementById('projectForm');
        const title = document.getElementById('projectModalTitle');

        if (projectId) {
            const project = this.projectManager.getProject(projectId);
            title.textContent = 'Edit Project';
            document.getElementById('projectId').value = projectId;
            document.getElementById('projectName').value = project.name;
            document.getElementById('projectDescription').value = project.description || '';
            document.getElementById('projectStatus').value = project.status;
            document.getElementById('projectPriority').value = project.priority;
            document.getElementById('projectDeadline').value = project.deadline || '';
        } else {
            title.textContent = 'Create New Project';
            form.reset();
            document.getElementById('projectId').value = '';
        }

        modal.classList.add('active');
    }

    handleProjectFormSubmit(e) {
        e.preventDefault();
        const projectId = document.getElementById('projectId').value;
        const projectData = {
            name: document.getElementById('projectName').value,
            description: document.getElementById('projectDescription').value,
            status: document.getElementById('projectStatus').value,
            priority: document.getElementById('projectPriority').value,
            deadline: document.getElementById('projectDeadline').value
        };

        if (projectId) {
            this.projectManager.updateProject(projectId, projectData);
            this.showToast('Project updated successfully');
        } else {
            this.projectManager.createProject(projectData);
            this.showToast('Project created successfully');
        }

        this.closeModal('projectModal');
        this.renderProjectsView();
    }

    openTaskModal(projectId, taskId = null) {
        const modal = document.getElementById('taskModal');
        const form = document.getElementById('taskForm');
        const title = document.getElementById('taskModalTitle');

        document.getElementById('taskProjectId').value = projectId;

        if (taskId) {
            const task = this.taskManager.getTask(taskId);
            title.textContent = 'Edit Task';
            document.getElementById('taskId').value = taskId;
            document.getElementById('taskName').value = task.name;
            document.getElementById('taskDescription').value = task.description || '';
            document.getElementById('taskStatus').value = task.status;
            document.getElementById('taskPriority').value = task.priority;
            document.getElementById('taskDueDate').value = task.dueDate || '';
            document.getElementById('taskAssignee').value = task.assignee || '';
        } else {
            title.textContent = 'Create New Task';
            form.reset();
            document.getElementById('taskId').value = '';
        }

        modal.classList.add('active');
    }

    handleTaskFormSubmit(e) {
        e.preventDefault();
        const taskId = document.getElementById('taskId').value;
        const projectId = document.getElementById('taskProjectId').value;
        const taskData = {
            projectId,
            name: document.getElementById('taskName').value,
            description: document.getElementById('taskDescription').value,
            status: document.getElementById('taskStatus').value,
            priority: document.getElementById('taskPriority').value,
            dueDate: document.getElementById('taskDueDate').value,
            assignee: document.getElementById('taskAssignee').value
        };

        if (taskId) {
            this.taskManager.updateTask(taskId, taskData);
            this.showToast('Task updated successfully');
        } else {
            this.taskManager.createTask(taskData);
            this.showToast('Task created successfully');
        }

        this.projectManager.updateProjectProgress(projectId, this.taskManager);
        this.closeModal('taskModal');
        this.openProjectDetail(projectId);
    }

    deleteProject(projectId) {
        this.projectManager.deleteProject(projectId);
        this.showToast('Project deleted successfully');
        this.renderProjectsView();
    }

    deleteTask(taskId) {
        const task = this.taskManager.getTask(taskId);
        this.taskManager.deleteTask(taskId);
        if (task && task.projectId) {
            this.projectManager.updateProjectProgress(task.projectId, this.taskManager);
        }
        this.showToast('Task deleted successfully');
        if (this.currentProjectId) {
            this.openProjectDetail(this.currentProjectId);
        }
    }

    confirmDelete(callback, itemType = 'item') {
        const modal = document.getElementById('confirmModal');
        const message = document.getElementById('confirmMessage');
        message.textContent = `Are you sure you want to delete this ${itemType}? This action cannot be undone.`;
        this.confirmCallback(callback);
        modal.classList.add('active');
    }

    openModal(modalId) {
        document.getElementById(modalId)?.classList.add('active');
    }

    closeModal(modalId) {
        document.getElementById(modalId)?.classList.remove('active');
    }

    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('collapsed');
    }

    toggleTheme() {
        const currentTheme = this.storage.getTheme();
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        this.storage.setTheme(newTheme);
        document.documentElement.setAttribute('data-theme', newTheme);
        const icon = document.querySelector('.theme-toggle i');
        if (icon) {
            icon.className = newTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }

    handleSearch(e) {
        const searchTerm = e.target.value.toLowerCase();
        if (this.currentView === 'projects') {
            const cards = document.querySelectorAll('.project-card');
            cards.forEach(card => {
                const title = card.querySelector('.project-title').textContent.toLowerCase();
                const description = card.textContent.toLowerCase();
                card.style.display = title.includes(searchTerm) || description.includes(searchTerm) ? '' : 'none';
            });
        }
    }

    showToast(message) {
        const toast = document.getElementById('toast');
        const messageEl = document.getElementById('toastMessage');
        if (messageEl) messageEl.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }

    updateClock() {
        const clockEl = document.getElementById('clock');
        if (clockEl) {
            const now = new Date();
            clockEl.textContent = now.toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit'
            });
        }
        setTimeout(() => this.updateClock(), 1000);
    }

    formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    setupTheme() {
        const theme = this.storage.getTheme();
        document.documentElement.setAttribute('data-theme', theme);
        const icon = document.querySelector('.theme-toggle i');
        if (icon) {
            icon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }
}

// ===== INITIALIZATION =====
// Initialize the application
let storage, projectManager, taskManager, kanbanManager, analyticsManager, uiController;

document.addEventListener('DOMContentLoaded', () => {
    // Initialize managers
    storage = new StorageManager();
    projectManager = new ProjectManager(storage);
    taskManager = new TaskManager(storage);
    kanbanManager = new KanbanManager(taskManager);
    analyticsManager = new AnalyticsManager(projectManager, taskManager);
    uiController = new UIController(projectManager, taskManager, kanbanManager, analyticsManager, storage);

    // Render initial view
    uiController.renderView('dashboard');
});

// Handle theme changes from system preferences
if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
        if (!storage || storage.getTheme() === 'auto') {
            document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
        }
    });
}
