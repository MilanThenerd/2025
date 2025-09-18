class SecureRUSApp {
    constructor() {
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user') || '{}');
        this.tempToken = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthStatus();
    }

    setupEventListeners() {
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });

        document.getElementById('mfaVerificationForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.verifyMFA();
        });

        document.getElementById('mfaSetupForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.verifyMFASetup();
        });

        document.getElementById('createConfidentialForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createConfidentialFile();
        });

        document.getElementById('editConfidentialForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveConfidentialFile();
        });

        document.getElementById('passwordPromptForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.executeWithPassword();
        });
    }

    checkAuthStatus() {
        if (this.token && this.user.id) {
            this.showAuthenticatedUI();
            this.routeBasedOnURL();
        } else {
            this.user = { role: 'Guest' };
            this.showUnauthenticatedUI();
            this.routeBasedOnURL();
        }
    }

    routeBasedOnURL() {
        const path = window.location.pathname;
        
        switch (path) {
            case '/register':
                this.showRegister();
                break;
            case '/login':
                this.showLogin();
                break;
            case '/two_factor':
                if (this.token) this.showMFASetup();
                else this.showLogin();
                break;
            case '/dashboard':
                if (this.token) this.showDashboard();
                else this.showLogin();
                break;
            case '/images_page':
                this.showImages();
                break;
            case '/documents_page':
                if (this.token) this.showDocuments();
                else this.showLogin();
                break;
            case '/confidential_page':
                if (this.token) this.showConfidential();
                else this.showLogin();
                break;
            case '/manage_page':
                if (this.token && ['Admin', 'Manager'].includes(this.user.role)) {
                    this.showManagement();
                } else {
                    this.showLogin();
                }
                break;
            case '/analytics_page':
                if (this.token && ['Admin', 'Manager'].includes(this.user.role)) {
                    this.showAnalytics();
                } else {
                    this.showLogin();
                }
                break;
            case '/':
            default:
                if (this.token) {
                    this.showDashboard();
                } else {
                    this.showWelcome();
                }
                break;
        }
    }

    showAuthenticatedUI() {
        document.getElementById('loginButton').style.display = 'none';
        document.getElementById('userDropdown').style.display = 'block';
        document.getElementById('userName').textContent = `${this.user.name} ${this.user.surname}`;

        if (['Admin', 'Manager'].includes(this.user.role)) {
            document.querySelector('.admin-manager-only').style.display = 'block';
        }
        if (this.user.role === 'Admin') {
            document.querySelector('.admin-only').style.display = 'block';
        }
    }

    showUnauthenticatedUI() {
        document.getElementById('loginButton').style.display = 'block';
        document.getElementById('userDropdown').style.display = 'none';
        document.querySelector('.admin-only').style.display = 'none';
        document.querySelector('.admin-manager-only').style.display = 'none';
    }

    async login() {
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        try {
            const response = await fetch('/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                if (data.requiresMFA) {
                    this.tempToken = data.tempToken;
                    this.showMFAVerification();
                } else {
                    this.handleSuccessfulLogin(data);
                }
            } else {
                this.showAlert(data.error || 'Login failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async verifyMFA() {
        const mfaCode = document.getElementById('mfaCode').value;

        try {
            const response = await fetch('/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                    token: this.tempToken, 
                    mfaCode: mfaCode 
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.handleSuccessfulLogin(data);
            } else {
                this.showAlert(data.error || 'MFA verification failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    handleSuccessfulLogin(data) {
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('token', this.token);
        localStorage.setItem('user', JSON.stringify(this.user));
        
        this.showAuthenticatedUI();
        this.showDashboard();
        this.showAlert('Login successful!', 'success');
    }

    async register() {
        const name = document.getElementById('regName').value;
        const surname = document.getElementById('regSurname').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;

        try {
            const response = await fetch('/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ name, surname, email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Registration successful! Please wait for admin approval.', 'success');
                this.showLogin();
            } else {
                if (data.errors && Array.isArray(data.errors)) {
                    data.errors.forEach(error => {
                        this.showAlert(error.msg, 'danger');
                    });
                } else {
                    this.showAlert(data.error || 'Registration failed', 'danger');
                }
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async setupMFA() {
        try {
            const response = await fetch('/two_factor', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                }
            });

            const data = await response.json();

            if (response.ok) {
                document.getElementById('mfaSetupContent').style.display = 'none';
                document.getElementById('mfaQRCode').style.display = 'block';
                document.getElementById('qrCodeContainer').innerHTML = `<img src="${data.qrCode}" alt="QR Code">`;
            } else {
                this.showAlert(data.error || 'Failed to setup MFA', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async verifyMFASetup() {
        const mfaCode = document.getElementById('mfaSetupCode').value;

        try {
            const response = await fetch('/verify_mfa_setup', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ token: mfaCode })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('MFA enabled successfully!', 'success');
                this.showDashboard();
                const modal = bootstrap.Modal.getInstance(document.getElementById('mfaSetupModal'));
                if (modal) modal.hide();
            } else {
                this.showAlert(data.error || 'MFA verification failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    logout() {
        this.token = null;
        this.user = {};
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.showUnauthenticatedUI();
        this.showWelcome();
        this.showAlert('Logged out successfully', 'info');
    }
    showWelcome() {
        this.hideAllSections();
        document.getElementById('welcome-section').style.display = 'block';
        if (window.location.pathname !== '/') {
            window.history.pushState({}, '', '/');
        }
    }

    showLogin() {
        this.hideAllSections();
        document.getElementById('login-section').style.display = 'block';
        if (window.location.pathname !== '/login') {
            window.history.pushState({}, '', '/login');
        }
    }

    showRegister() {
        this.hideAllSections();
        document.getElementById('register-section').style.display = 'block';
        if (window.location.pathname !== '/register') {
            window.history.pushState({}, '', '/register');
        }
    }

    showMFAVerification() {
        this.hideAllSections();
        document.getElementById('mfa-verification-section').style.display = 'block';
    }

    showMFASetup() {
        this.hideAllSections();
        document.getElementById('mfa-setup-section').style.display = 'block';
        document.getElementById('mfaSetupContent').style.display = 'block';
        document.getElementById('mfaQRCode').style.display = 'none';
        if (window.location.pathname !== '/two_factor') {
            window.history.pushState({}, '', '/two_factor');
        }
    }

    showDashboard() {
        this.hideAllSections();
        document.getElementById('dashboard-section').style.display = 'block';
        if (window.location.pathname !== '/dashboard') {
            window.history.pushState({}, '', '/dashboard');
        }
    }

    async showImages() {
        this.hideAllSections();
        document.getElementById('images-section').style.display = 'block';
        
        if (this.hasPermission('images', 'create')) {
            document.getElementById('uploadImagesBtn').style.display = 'block';
        }
        
        if (window.location.pathname !== '/images_page') {
            window.history.pushState({}, '', '/images_page');
        }
        
        await this.loadFiles('images');
    }

    async showDocuments() {
        this.hideAllSections();
        document.getElementById('documents-section').style.display = 'block';
        
        if (this.hasPermission('documents', 'create')) {
            document.getElementById('uploadDocumentsBtn').style.display = 'block';
        }
        
        if (window.location.pathname !== '/documents_page') {
            window.history.pushState({}, '', '/documents_page');
        }
        
        await this.loadFiles('documents');
    }

    async showConfidential() {
        this.hideAllSections();
        document.getElementById('confidential-section').style.display = 'block';
        
        if (this.hasPermission('confidential', 'create')) {
            document.getElementById('createConfidentialBtn').style.display = 'block';
        }
        
        if (window.location.pathname !== '/confidential_page') {
            window.history.pushState({}, '', '/confidential_page');
        }
        
        await this.loadFiles('confidential');
    }

    async showManagement() {
        if (!['Admin', 'Manager'].includes(this.user.role)) {
            this.showAlert('Access denied', 'danger');
            return;
        }
        
        this.hideAllSections();
        document.getElementById('management-section').style.display = 'block';
        
        if (window.location.pathname !== '/manage_page') {
            window.history.pushState({}, '', '/manage_page');
        }
        
        await this.loadUsers();
    }

    async showAnalytics() {
        if (!['Admin', 'Manager'].includes(this.user.role)) {
            this.showAlert('Access denied', 'danger');
            return;
        }
        
        this.hideAllSections();
        document.getElementById('analytics-section').style.display = 'block';
        
        if (window.location.pathname !== '/analytics_page') {
            window.history.pushState({}, '', '/analytics_page');
        }
        
        await this.loadAnalytics();
    }

    hideAllSections() {
        const sections = document.querySelectorAll('.section');
        sections.forEach(section => {
            section.style.display = 'none';
        });
        document.getElementById('welcome-section').style.display = 'none';
    }

    hasPermission(resource, action) {
        const permissions = {
            'Admin': {
                'images': ['create', 'read', 'write', 'delete'],
                'documents': ['create', 'read', 'write', 'delete'],
                'confidential': ['create', 'read', 'write', 'delete']
            },
            'Manager': {
                'images': ['create', 'read', 'write', 'delete'],
                'documents': ['create', 'read', 'write', 'delete'],
                'confidential': ['create', 'read', 'write']
            },
            'User': {
                'images': ['create', 'read', 'write'],
                'documents': ['create', 'read', 'write'],
                'confidential': ['read']
            },
            'Guest': {
                'images': ['read'],
                'documents': [],
                'confidential': []
            }
        };

        const userPerms = permissions[this.user.role];
        return userPerms && userPerms[resource] && userPerms[resource].includes(action);
    }

    async loadFiles(fileType) {
        try {
            const headers = {};
            if (this.token) {
                headers['Authorization'] = `Bearer ${this.token}`;
            }
            
            const response = await fetch(`/${fileType}?action=list`, {
                method: 'GET',
                headers: headers
            });

            const data = await response.json();

            if (response.ok) {
                this.displayFiles(data.files, fileType);
            } else {
                this.showAlert(data.error || 'Failed to load files', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    displayFiles(files, fileType) {
        let container;
        if (fileType === 'images') {
            container = document.getElementById('imagesList');
            container.className = 'image-gallery';
        } else if (fileType === 'documents') {
            container = document.getElementById('documentsList');
            container.className = '';
        } else {
            container = document.getElementById('confidentialList');
            container.className = '';
        }

        if (files.length === 0) {
            container.innerHTML = '<p class="text-muted">No files found.</p>';
            return;
        }

        if (fileType === 'images') {
            container.innerHTML = files.map(file => `
                <div class="image-item">
                    <i class="fas fa-image fa-3x text-primary mb-2"></i>
                    <h6>${file.original_name}</h6>
                    <small class="text-muted">By: ${file.name} ${file.surname}</small><br>
                    <small class="text-muted">${new Date(file.created_at).toLocaleDateString()}</small>
                    <div class="mt-2">
                        ${this.hasPermission('images', 'read') ? 
                            `<button class="btn btn-sm btn-primary" onclick="app.downloadFile(${file.id}, 'images')">
                                <i class="fas fa-download"></i>
                            </button>` : ''}
                        ${this.hasPermission('images', 'delete') ? 
                            `<button class="btn btn-sm btn-danger" onclick="app.deleteFile(${file.id}, 'images')">
                                <i class="fas fa-trash"></i>
                            </button>` : ''}
                    </div>
                </div>
            `).join('');
        } else if (fileType === 'documents') {
            container.innerHTML = `
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead>
                            <tr>
                                <th><i class="fas fa-file"></i> File</th>
                                <th><i class="fas fa-user"></i> Created By</th>
                                <th><i class="fas fa-calendar"></i> Date</th>
                                <th><i class="fas fa-cogs"></i> Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${files.map(file => `
                                <tr>
                                    <td>
                                        <i class="fas fa-file-alt file-type-document"></i>
                                        ${file.original_name}
                                    </td>
                                    <td>${file.name} ${file.surname}</td>
                                    <td>${new Date(file.created_at).toLocaleDateString()}</td>
                                    <td>
                                        ${this.hasPermission('documents', 'read') ? 
                                            `<button class="btn btn-sm btn-primary me-1" onclick="app.downloadFile(${file.id}, 'documents')">
                                                <i class="fas fa-download"></i>
                                            </button>` : ''}
                                        ${this.hasPermission('documents', 'delete') ? 
                                            `<button class="btn btn-sm btn-danger" onclick="app.deleteFile(${file.id}, 'documents')">
                                                <i class="fas fa-trash"></i>
                                            </button>` : ''}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            container.innerHTML = `
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead>
                            <tr>
                                <th><i class="fas fa-lock"></i> File</th>
                                <th><i class="fas fa-user"></i> Created By</th>
                                <th><i class="fas fa-calendar"></i> Date</th>
                                <th><i class="fas fa-cogs"></i> Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${files.map(file => `
                                <tr>
                                    <td>
                                        <i class="fas fa-file-shield file-type-confidential"></i>
                                        ${file.original_name}
                                        <span class="security-level-high">ENCRYPTED</span>
                                    </td>
                                    <td>${file.name} ${file.surname}</td>
                                    <td>${new Date(file.created_at).toLocaleDateString()}</td>
                                    <td>
                                        ${this.hasPermission('confidential', 'read') ? 
                                            `<button class="btn btn-sm btn-warning me-1" onclick="app.readConfidentialFile(${file.id})">
                                                <i class="fas fa-eye"></i> View
                                            </button>` : ''}
                                        ${this.hasPermission('confidential', 'write') ? 
                                            `<button class="btn btn-sm btn-info me-1" onclick="app.editConfidentialFile(${file.id})">
                                                <i class="fas fa-edit"></i> Edit
                                            </button>` : ''}
                                        ${this.hasPermission('confidential', 'delete') ? 
                                            `<button class="btn btn-sm btn-danger" onclick="app.deleteFile(${file.id}, 'confidential')">
                                                <i class="fas fa-trash"></i>
                                            </button>` : ''}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
    }

    showUploadModal(fileType) {
        document.getElementById('uploadType').value = fileType;
        document.getElementById('uploadModalTitle').textContent = `Upload ${fileType.charAt(0).toUpperCase() + fileType.slice(1)}`;
        const modal = new bootstrap.Modal(document.getElementById('uploadModal'));
        modal.show();
    }

    async uploadFile() {
        const fileInput = document.getElementById('fileInput');
        const fileType = document.getElementById('uploadType').value;
        
        if (!fileInput.files[0]) {
            this.showAlert('Please select a file', 'warning');
            return;
        }

        const formData = new FormData();
        formData.append('file', fileInput.files[0]);
        formData.append('action', 'create');

        try {
            const response = await fetch(`/${fileType}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                },
                body: formData
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('File uploaded successfully!', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('uploadModal'));
                modal.hide();
                this.loadFiles(fileType);
                fileInput.value = '';
            } else {
                this.showAlert(data.error || 'Upload failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async downloadFile(fileId, fileType) {
        try {
            const response = await fetch(`/${fileType}?action=read&fileId=${fileId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                }
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = '';
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
            } else {
                const data = await response.json();
                this.showAlert(data.error || 'Download failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async deleteFile(fileId, fileType) {
        if (!confirm('Are you sure you want to delete this file?')) {
            return;
        }

        try {
            const response = await fetch(`/${fileType}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'delete',
                    fileId: fileId
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('File deleted successfully!', 'success');
                this.loadFiles(fileType);
            } else {
                this.showAlert(data.error || 'Delete failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    showCreateConfidentialModal() {
        const modal = new bootstrap.Modal(document.getElementById('createConfidentialModal'));
        modal.show();
    }

    async createConfidentialFile() {
        const filename = document.getElementById('confidentialFilename').value;
        const content = document.getElementById('confidentialContent').value;
        const password = document.getElementById('confidentialPassword').value;
        const mfaCode = document.getElementById('confidentialMFA').value;

        try {
            const response = await fetch('/confidential', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'create',
                    filename: filename,
                    content: content,
                    password: password,
                    mfaCode: mfaCode
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Confidential file created successfully!', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('createConfidentialModal'));
                modal.hide();
                document.getElementById('createConfidentialForm').reset();
                this.loadFiles('confidential');
            } else {
                this.showAlert(data.error || 'Creation failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async readConfidentialFile(fileId) {
        document.getElementById('passwordPromptFileId').value = fileId;
        document.getElementById('passwordPromptAction').value = 'read';
        document.getElementById('filePassword').value = '';
        
        const modal = new bootstrap.Modal(document.getElementById('passwordPromptModal'));
        modal.show();
    }

    async executeWithPassword() {
        const fileId = document.getElementById('passwordPromptFileId').value;
        const action = document.getElementById('passwordPromptAction').value;
        const password = document.getElementById('filePassword').value;

        if (action === 'read') {
            await this.readConfidentialFileWithPassword(fileId, password);
        } else if (action === 'edit') {
            await this.editConfidentialFileWithPassword(fileId, password);
        }

        const modal = bootstrap.Modal.getInstance(document.getElementById('passwordPromptModal'));
        modal.hide();
    }

    async readConfidentialFileWithPassword(fileId, password) {
        try {
            const response = await fetch(`/confidential?action=read&fileId=${fileId}&password=${encodeURIComponent(password)}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                }
            });

            const data = await response.json();

            if (response.ok) {
                const content = `
                    <div class="modal fade" id="viewConfidentialModal" tabindex="-1">
                        <div class="modal-dialog modal-lg">
                            <div class="modal-content">
                                <div class="modal-header bg-warning">
                                    <h5 class="modal-title">
                                        <i class="fas fa-lock"></i> ${data.filename}
                                    </h5>
                                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                                </div>
                                <div class="modal-body">
                                    <pre style="white-space: pre-wrap; background: #f8f9fa; padding: 15px; border-radius: 5px;">${data.content}</pre>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                
                const existingModal = document.getElementById('viewConfidentialModal');
                if (existingModal) {
                    existingModal.remove();
                }
                
                document.body.insertAdjacentHTML('beforeend', content);
                
                const modal = new bootstrap.Modal(document.getElementById('viewConfidentialModal'));
                modal.show();
                
                document.getElementById('viewConfidentialModal').addEventListener('hidden.bs.modal', function() {
                    this.remove();
                });
                
            } else {
                this.showAlert(data.error || 'Failed to read file', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async editConfidentialFile(fileId) {
        document.getElementById('passwordPromptFileId').value = fileId;
        document.getElementById('passwordPromptAction').value = 'edit';
        document.getElementById('filePassword').value = '';
        
        const modal = new bootstrap.Modal(document.getElementById('passwordPromptModal'));
        modal.show();
    }

    async editConfidentialFileWithPassword(fileId, password) {
        try {
            const response = await fetch(`/confidential?action=read&fileId=${fileId}&password=${encodeURIComponent(password)}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                }
            });

            const data = await response.json();

            if (response.ok) {
                document.getElementById('editConfidentialFileId').value = fileId;
                document.getElementById('editConfidentialFilename').value = data.filename;
                document.getElementById('editConfidentialContent').value = data.content;
                document.getElementById('editConfidentialPassword').value = password;
                document.getElementById('editConfidentialMFA').value = '';
                
                const modal = new bootstrap.Modal(document.getElementById('editConfidentialModal'));
                modal.show();
            } else {
                this.showAlert(data.error || 'Failed to load file - check your password', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async saveConfidentialFile() {
        const fileId = document.getElementById('editConfidentialFileId').value;
        const content = document.getElementById('editConfidentialContent').value;
        const password = document.getElementById('editConfidentialPassword').value;
        const mfaCode = document.getElementById('editConfidentialMFA').value;

        try {
            const response = await fetch('/confidential', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'write',
                    fileId: fileId,
                    content: content,
                    password: password,
                    mfaCode: mfaCode
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Confidential file updated successfully!', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('editConfidentialModal'));
                modal.hide();
                this.loadFiles('confidential');
            } else {
                this.showAlert(data.error || 'Update failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async loadUsers() {
        try {
            const response = await fetch('/manage', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayUsers(data.users);
            } else {
                this.showAlert(data.error || 'Failed to load users', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    displayUsers(users) {
        const container = document.getElementById('usersList');
        
        if (users.length === 0) {
            container.innerHTML = '<p class="text-muted">No users found.</p>';
            return;
        }

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead>
                        <tr>
                            <th><i class="fas fa-user"></i> User</th>
                            <th><i class="fas fa-envelope"></i> Email</th>
                            <th><i class="fas fa-user-tag"></i> Role</th>
                            <th><i class="fas fa-check-circle"></i> Status</th>
                            <th><i class="fas fa-calendar"></i> Registered</th>
                            <th><i class="fas fa-cogs"></i> Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${users.map(user => `
                            <tr>
                                <td>${user.name} ${user.surname}</td>
                                <td>${user.email}</td>
                                <td>
                                    <span class="role-badge role-${user.role.toLowerCase()}">${user.role}</span>
                                </td>
                                <td>
                                    <span class="status-${user.approved ? 'approved' : 'pending'}">
                                        <i class="fas fa-${user.approved ? 'check' : 'clock'}"></i>
                                        ${user.approved ? 'Approved' : 'Pending'}
                                    </span>
                                </td>
                                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                                <td>
                                    ${!user.approved ? 
                                        `<button class="btn btn-sm btn-success me-1" onclick="app.approveUser(${user.id})">
                                            <i class="fas fa-check"></i> Approve
                                        </button>` : 
                                        `<button class="btn btn-sm btn-warning me-1" onclick="app.revokeUser(${user.id})">
                                            <i class="fas fa-ban"></i> Revoke
                                        </button>`
                                    }
                                    ${this.user.role === 'Admin' ? 
                                        `<div class="btn-group" role="group">
                                            <button type="button" class="btn btn-sm btn-outline-primary dropdown-toggle" data-bs-toggle="dropdown">
                                                <i class="fas fa-user-tag"></i> Role
                                            </button>
                                            <ul class="dropdown-menu">
                                                <li><a class="dropdown-item" href="#" onclick="app.assignRole(${user.id}, 'Admin')">Admin</a></li>
                                                <li><a class="dropdown-item" href="#" onclick="app.assignRole(${user.id}, 'Manager')">Manager</a></li>
                                                <li><a class="dropdown-item" href="#" onclick="app.assignRole(${user.id}, 'User')">User</a></li>
                                                <li><a class="dropdown-item" href="#" onclick="app.assignRole(${user.id}, 'Guest')">Guest</a></li>
                                            </ul>
                                        </div>` : ''
                                    }
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    async approveUser(userId) {
        try {
            const response = await fetch('/manage/approve', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('User approved successfully!', 'success');
                this.loadUsers();
            } else {
                this.showAlert(data.error || 'Approval failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async revokeUser(userId) {
        if (!confirm('Are you sure you want to revoke this user\'s access?')) {
            return;
        }

        try {
            const response = await fetch('/manage/revoke', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('User access revoked successfully!', 'success');
                this.loadUsers();
            } else {
                this.showAlert(data.error || 'Revoke failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async assignRole(userId, role) {
        try {
            const response = await fetch('/manage/role', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userId, role })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert(`Role assigned successfully!`, 'success');
                this.loadUsers();
            } else {
                this.showAlert(data.error || 'Role assignment failed', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    async loadAnalytics() {
        try {
            const response = await fetch('/analytics', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayAnalytics(data.analytics, data.logs);
            } else {
                this.showAlert(data.error || 'Failed to load analytics', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error occurred', 'danger');
        }
    }

    displayAnalytics(analytics, logs) {
        document.getElementById('totalRequests').textContent = analytics.totalRequests;
        document.getElementById('uniqueUsers').textContent = analytics.uniqueUsers;
        document.getElementById('anomaliesCount').textContent = analytics.anomalies.length;
        document.getElementById('highSeverityAnomalies').textContent = 
            analytics.anomalies.filter(a => a.severity === 'high').length;

        const recentLogs = document.getElementById('recentLogs');
        recentLogs.innerHTML = logs.slice(0, 20).map(log => `
            <div class="log-entry ${log.success === 0 ? 'error' : ''}">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <strong>${log.action} ${log.endpoint}</strong><br>
                        <small class="text-muted">
                            ${log.name ? `${log.name} ${log.surname}` : 'Anonymous'} 
                            (${log.role || 'N/A'}) - ${log.ip_address}
                        </small>
                    </div>
                    <small class="text-muted">${new Date(log.timestamp).toLocaleString()}</small>
                </div>
            </div>
        `).join('');

        const anomaliesList = document.getElementById('anomaliesList');
        if (analytics.anomalies.length === 0) {
            anomaliesList.innerHTML = '<p class="text-muted">No anomalies detected.</p>';
        } else {
            anomaliesList.innerHTML = analytics.anomalies.map(anomaly => `
                <div class="anomaly-alert anomaly-${anomaly.severity} p-3">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <strong>${anomaly.type.replace(/_/g, ' ').toUpperCase()}</strong><br>
                            <span>${anomaly.description}</span>
                            ${anomaly.count ? `<br><small>Count: ${anomaly.count}</small>` : ''}
                        </div>
                        <span class="badge bg-${anomaly.severity === 'high' ? 'danger' : anomaly.severity === 'medium' ? 'warning' : 'info'}">
                            ${anomaly.severity.toUpperCase()}
                        </span>
                    </div>
                    ${anomaly.timestamp ? 
                        `<small class="text-muted">Time: ${new Date(anomaly.timestamp).toLocaleString()}</small>` : ''}
                </div>
            `).join('');
        }
    }

    showAlert(message, type = 'info') {
        const alertContainer = document.createElement('div');
        alertContainer.innerHTML = `
            <div class="alert alert-${type} alert-dismissible fade show position-fixed" 
                 style="top: 20px; right: 20px; z-index: 9999; min-width: 300px;">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
        document.body.appendChild(alertContainer);

        setTimeout(() => {
            const alert = alertContainer.querySelector('.alert');
            if (alert) {
                const bsAlert = new bootstrap.Alert(alert);
                bsAlert.close();
            }
        }, 5000);
    }
}

function showDashboard() { app.showDashboard(); }
function showImages() { app.showImages(); }
function showDocuments() { app.showDocuments(); }
function showConfidential() { app.showConfidential(); }
function showManagement() { app.showManagement(); }
function showAnalytics() { app.showAnalytics(); }
function showLogin() { app.showLogin(); }
function showRegister() { app.showRegister(); }
function showMFASetup() { app.showMFASetup(); }
function logout() { app.logout(); }
function setupMFA() { app.setupMFA(); }
function showUploadModal(type) { app.showUploadModal(type); }
function uploadFile() { app.uploadFile(); }
function showCreateConfidentialModal() { app.showCreateConfidentialModal(); }
function createConfidentialFile() { app.createConfidentialFile(); }
function saveConfidentialFile() { app.saveConfidentialFile(); }


const app = new SecureRUSApp();
