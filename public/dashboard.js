// Dashboard JavaScript

let signatures = [];
let currentView = 'overview';
let searchTimeout = null;
let downloadStatus = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
  checkAuth();
});

// Check authentication
async function checkAuth() {
  try {
    const response = await fetch('/api/admin-status');
    const data = await response.json();
    
    if (!data.isAdmin) {
      window.location.href = '/admin';
      return;
    }
    
    await Promise.all([
      loadDashboardData(),
      loadDownloadStatus(),
      setupSearch()
    ]);
  } catch (error) {
    console.error('Auth check failed:', error);
    window.location.href = '/admin';
  }
}

// Load download status
async function loadDownloadStatus() {
  try {
    const response = await fetch('/api/download-status');
    downloadStatus = await response.json();
    updateDownloadStatusDisplay();
  } catch (error) {
    console.error('Error loading download status:', error);
  }
}

// Update download status display
function updateDownloadStatusDisplay() {
  const statusContainer = document.getElementById('downloadStatusContainer');
  if (!statusContainer) return;
  
  if (downloadStatus) {
    const { downloadCount, limit, isPaid, remaining, tillNumber, contactEmail } = downloadStatus;
    
    if (isPaid) {
      statusContainer.innerHTML = `
        <div style="background: linear-gradient(135deg, #10b981, #059669); color: white; padding: 12px 20px; border-radius: 8px; display: flex; align-items: center; gap: 12px;">
          <i class="fas fa-crown"></i>
          <span><strong>Premium Account</strong> - Unlimited Downloads</span>
        </div>
      `;
    } else {
      statusContainer.innerHTML = `
        <div style="background: linear-gradient(135deg, #f59e0b, #d97706); color: white; padding: 12px 20px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <i class="fas fa-clock"></i>
            <span>Free Plan: <strong>${remaining}</strong> download${remaining !== 1 ? 's' : ''} remaining today</span>
          </div>
          <button onclick="showUpgradeModal()" style="background: white; color: #f59e0b; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: 600;">
            <i class="fas fa-star"></i> Upgrade
          </button>
        </div>
      `;
    }
  }
}

// Show upgrade modal
function showUpgradeModal() {
  const modal = document.createElement('div');
  modal.id = 'upgradeModal';
  modal.style.cssText = 'position:fixed;z-index:10000;left:0;top:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;';
  modal.innerHTML = `
    <div style="background:white;padding:40px;border-radius:16px;max-width:500px;width:90%;text-align:center;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);">
      <div style="font-size:48px;margin-bottom:20px;">💎</div>
      <h2 style="color:#1f2937;margin-bottom:16px;">Upgrade to Premium</h2>
      <p style="color:#6b7280;margin-bottom:24px;">Get unlimited signature downloads!</p>
      
      <div style="background:#fef3c7;border:2px solid #f59e0b;border-radius:12px;padding:20px;margin-bottom:24px;text-align:left;">
        <h4 style="color:#92400e;margin-bottom:12px;"><i class="fas fa-info-circle"></i> Payment Instructions:</h4>
        <ol style="color:#78350f;font-size:14px;padding-left:20px;line-height:2;">
          <li>Pay <strong>KSh 500</strong> to Till Number: <strong style="font-size:18px;">8330682</strong></li>
          <li>Take a screenshot of the payment</li>
          <li>Send the screenshot to: <strong>celestakim018@gmail.com</strong></li>
          <li>You will receive access within 24 hours</li>
        </ol>
      </div>
      
      <div style="display:flex;gap:12px;justify-content:center;">
        <button onclick="closeUpgradeModal()" style="padding:12px 24px;border:1px solid #d1d5db;border-radius:8px;background:white;cursor:pointer;font-weight:500;">Close</button>
        <a href="mailto:celestakim018@gmail.com?subject=Upgrade to Premium - Payment Confirmation" style="padding:12px 24px;background:#4f46e5;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:500;text-decoration:none;display:inline-flex;align-items:center;gap:8px;">
          <i class="fas fa-envelope"></i> Contact Now
        </a>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeUpgradeModal();
  });
}

// Close upgrade modal
function closeUpgradeModal() {
  const modal = document.getElementById('upgradeModal');
  if (modal) modal.remove();
}

// Setup search functionality
function setupSearch() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        searchSignatures(e.target.value);
      }, 300);
    });
  }
}

// Search signatures
async function searchSignatures(query) {
  try {
    const url = query ? `/api/signatures/search?q=${encodeURIComponent(query)}` : '/api/signatures';
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to search signatures');
    
    signatures = await response.json();
    renderSignaturesTable();
    updateStats();
  } catch (error) {
    console.error('Error searching signatures:', error);
    showToast('Failed to search signatures', 'error');
  }
}

// Load all dashboard data
async function loadDashboardData() {
  await Promise.all([
    loadSignatures(),
    loadStats(),
    loadActivity()
  ]);
}

// Load signatures from API
async function loadSignatures() {
  try {
    const response = await fetch('/api/signatures');
    if (!response.ok) throw new Error('Failed to fetch signatures');
    
    signatures = await response.json();
    renderSignaturesTable();
    // Stats are already loaded via loadStats(), no need to recalculate
  } catch (error) {
    console.error('Error loading signatures:', error);
    showToast('Failed to load signatures', 'error');
  }
}

// Render signatures table
function renderSignaturesTable() {
  const tbody = document.getElementById('signaturesBody');
  
  if (signatures.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="empty-state">
            <i class="fas fa-inbox"></i>
            <h3>No signatures yet</h3>
            <p>Collect signatures to see them here</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const recentSignatures = signatures.slice(0, 10);
  tbody.innerHTML = recentSignatures.map(sig => `
    <tr>
      <td>
        <div class="signature-cell">
          <div style="width: 36px; height: 36px; border-radius: 8px; background: linear-gradient(135deg, #4f46e5, #4338ca); display: flex; align-items: center; justify-content: center; color: white; font-weight: 600;">
            ${sig.name.charAt(0).toUpperCase()}
          </div>
          <span style="font-weight: 500;">${escapeHtml(sig.name)}</span>
        </div>
      </td>
      <td>${escapeHtml(sig.email)}</td>
      <td>${formatDate(sig.created_at)}</td>
      <td>
        <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="viewSignature(${sig.id})">
          <i class="fas fa-eye"></i> View
        </button>
      </td>
    </tr>
  `).join('');
}

// Load statistics
async function loadStats() {
  try {
    const response = await fetch('/api/dashboard-stats');
    if (!response.ok) throw new Error('Failed to fetch stats');
    
    const stats = await response.json();
    updateStatsDisplay(stats);
  } catch (error) {
    console.error('Error loading stats:', error);
    // Calculate stats locally if API fails
    calculateLocalStats();
  }
}

// Calculate stats locally
function calculateLocalStats() {
  const stats = {
    total: signatures.length,
    today: getTodaySignatures(),
    uniqueEmails: getUniqueEmails(),
    thisWeek: getThisWeekSignatures()
  };
  updateStatsDisplay(stats);
}

// Update stats display
function updateStatsDisplay(stats) {
  animateNumber('totalSignatures', stats.total || 0);
  animateNumber('todaySignatures', stats.today || 0);
  animateNumber('uniqueEmails', stats.uniqueEmails || 0);
  animateNumber('recentSignatures', stats.thisWeek || 0);
}

// Update stats from loaded signatures
function updateStats() {
  calculateLocalStats();
}

// Helper functions for stats
function getTodaySignatures() {
  const today = new Date().toISOString().split('T')[0];
  return signatures.filter(sig => sig.created_at && sig.created_at.startsWith(today)).length;
}

function getUniqueEmails() {
  const emails = new Set(signatures.map(sig => sig.email));
  return emails.size;
}

function getThisWeekSignatures() {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  return signatures.filter(sig => sig.created_at && new Date(sig.created_at) >= weekAgo).length;
}

// Load activity
function loadActivity() {
  const activityList = document.getElementById('activityList');
  
  if (signatures.length === 0) {
    activityList.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-inbox"></i>
        <h3>No recent activity</h3>
        <p>Signatures will appear here</p>
      </div>
    `;
    return;
  }

  const recentActivity = signatures.slice(0, 5);
  activityList.innerHTML = recentActivity.map((sig, index) => `
    <div class="activity-item">
      <div class="activity-icon" style="background: ${getActivityColor(index)}; color: white;">
        <i class="fas fa-pen-fancy"></i>
      </div>
      <div class="activity-content">
        <div class="activity-title">New signature from ${escapeHtml(sig.name)}</div>
        <div class="activity-time">${formatRelativeTime(sig.created_at)}</div>
      </div>
    </div>
  `).join('');
}

// Get activity color
function getActivityColor(index) {
  const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
  return colors[index % colors.length];
}

// View signature details
async function viewSignature(id) {
  try {
    const response = await fetch(`/api/signature/${id}`);
    if (!response.ok) throw new Error('Failed to fetch signature');
    
    const signature = await response.json();
    
    document.getElementById('detailName').textContent = signature.name;
    document.getElementById('detailEmail').textContent = signature.email;
    document.getElementById('detailDate').textContent = formatDate(signature.created_at);
    document.getElementById('detailId').textContent = `#${signature.id}`;
    document.getElementById('detailSignature').src = signature.signature_data;
    
    // Add delete and export buttons to modal
    const modalHeader = document.querySelector('#signatureModal .modal-header');
    
    // Remove existing buttons if any
    const existingDeleteBtn = document.getElementById('deleteBtn');
    if (existingDeleteBtn) existingDeleteBtn.remove();
    const existingExportBtn = document.getElementById('exportPngBtn');
    if (existingExportBtn) existingExportBtn.remove();
    
    // Add export PNG button
    const exportBtn = document.createElement('button');
    exportBtn.id = 'exportPngBtn';
    exportBtn.className = 'btn btn-secondary';
    exportBtn.style.background = '#10b981';
    exportBtn.style.color = 'white';
    exportBtn.style.marginTop = '16px';
    exportBtn.style.marginRight = '8px';
    exportBtn.innerHTML = '<i class="fas fa-download"></i> Export PNG';
    exportBtn.onclick = () => exportSignatureAsPng(signature);
    modalHeader.appendChild(exportBtn);
    
    // Add delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.id = 'deleteBtn';
    deleteBtn.className = 'btn btn-danger';
    deleteBtn.style.background = '#ef4444';
    deleteBtn.style.color = 'white';
    deleteBtn.style.marginTop = '16px';
    deleteBtn.style.marginRight = '8px';
    deleteBtn.innerHTML = '<i class="fas fa-trash"></i> Delete';
    deleteBtn.onclick = () => deleteSignature(id);
    modalHeader.appendChild(deleteBtn);
    
    document.getElementById('signatureModal').style.display = 'block';
  } catch (error) {
    console.error('Error viewing signature:', error);
    showToast('Failed to load signature details', 'error');
  }
}

// Export signature as PNG
async function exportSignatureAsPng(signature) {
  // Check download status first
  try {
    const response = await fetch('/api/download-status');
    const status = await response.json();
    
    if (!status.isPaid && status.remaining <= 0) {
      // Show upgrade modal
      showUpgradeModal();
      return;
    }
    
    // Record the download
    await fetch('/api/record-download', { method: 'POST' });
  } catch (error) {
    console.error('Error checking download status:', error);
  }
  
  const img = document.getElementById('detailSignature');
  
  // Create a canvas to draw the signature with metadata
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  // Set canvas size to match image
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  
  // Draw the signature image
  ctx.drawImage(img, 0, 0);
  
  // Convert to blob and download
  canvas.toBlob((blob) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signature_${signature.name.replace(/[^a-z0-9]/gi, '_')}_${signature.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    // Update download status display
    loadDownloadStatus();
    showToast('Signature exported as PNG', 'success');
  }, 'image/png');
}

// Delete signature
async function deleteSignature(id) {
  if (!confirm('Are you sure you want to delete this signature? This action cannot be undone.')) {
    return;
  }
  
  try {
    const response = await fetch(`/api/signature/${id}`, {
      method: 'DELETE'
    });
    
    if (!response.ok) throw new Error('Failed to delete signature');
    
    showToast('Signature deleted successfully', 'success');
    closeModal();
    await loadDashboardData();
  } catch (error) {
    console.error('Error deleting signature:', error);
    showToast('Failed to delete signature', 'error');
  }
}

// Close modal
function closeModal() {
  document.getElementById('signatureModal').style.display = 'none';
  // Remove export button if exists
  const exportBtn = document.getElementById('exportPngBtn');
  if (exportBtn) {
    exportBtn.remove();
  }
}

// Close modal on outside click
window.addEventListener('click', (e) => {
  const modal = document.getElementById('signatureModal');
  if (e.target === modal) {
    closeModal();
  }
});

// Refresh data
async function refreshData() {
  showToast('Refreshing data...', 'success');
  await loadDashboardData();
  showToast('Data refreshed successfully', 'success');
}

// Logout function
async function logout() {
  try {
    await fetch('/api/admin-logout', { method: 'POST' });
    window.location.href = '/';
  } catch (error) {
    console.error('Error logging out:', error);
    window.location.href = '/admin';
  }
}

// Export data
function exportData() {
  if (signatures.length === 0) {
    showToast('No data to export', 'error');
    return;
  }

  const csv = generateCSV();
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `signatures_export_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
  
  showToast('Data exported successfully', 'success');
}

// Generate CSV
function generateCSV() {
  const headers = ['ID', 'Name', 'Email', 'Created At'];
  const rows = signatures.map(sig => [
    sig.id,
    sig.name,
    sig.email,
    sig.created_at
  ]);
  
  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

// Switch view
function switchView(view) {
  // Update active nav item
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  event.target.closest('.nav-item').classList.add('active');
  
  currentView = view;
  
  if (view === 'signatures') {
    // Show all signatures in a more detailed view
    showAllSignatures();
  } else if (view === 'analytics') {
    showAnalytics();
  } else if (view === 'settings') {
    showSettings();
  }
}

// Show all signatures
function showAllSignatures() {
  const tbody = document.getElementById('signaturesBody');
  
  if (signatures.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="empty-state">
            <i class="fas fa-inbox"></i>
            <h3>No signatures yet</h3>
            <p>Collect signatures to see them here</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = signatures.map(sig => `
    <tr>
      <td>
        <div class="signature-cell">
          <div style="width: 36px; height: 36px; border-radius: 8px; background: linear-gradient(135deg, #4f46e5, #4338ca); display: flex; align-items: center; justify-content: center; color: white; font-weight: 600;">
            ${sig.name.charAt(0).toUpperCase()}
          </div>
          <span style="font-weight: 500;">${escapeHtml(sig.name)}</span>
        </div>
      </td>
      <td>${escapeHtml(sig.email)}</td>
      <td>${formatDate(sig.created_at)}</td>
      <td>
        <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="viewSignature(${sig.id})">
          <i class="fas fa-eye"></i> View
        </button>
      </td>
    </tr>
  `).join('');
  
  document.querySelector('.card-title').textContent = `All Signatures (${signatures.length})`;
}

// Show analytics (placeholder)
function showAnalytics() {
  const tbody = document.getElementById('signaturesBody');
  const stats = calculateLocalStats();
  
  tbody.innerHTML = `
    <tr>
      <td colspan="4">
        <div style="text-align: center; padding: 40px;">
          <i class="fas fa-chart-line" style="font-size: 48px; color: #9ca3af; margin-bottom: 16px;"></i>
          <h3 style="color: #1f2937; margin-bottom: 8px;">Analytics Coming Soon</h3>
          <p style="color: #6b7280;">Track signature trends and insights</p>
        </div>
      </td>
    </tr>
  `;
}

// Show settings
function showSettings() {
  const tbody = document.getElementById('signaturesBody');
  
  tbody.innerHTML = `
    <tr>
      <td colspan="4">
        <div style="padding: 20px;">
          <h3 style="color: #1f2937; margin-bottom: 24px;">Change Password</h3>
          
          <div id="passwordMessage" style="display: none; padding: 12px; border-radius: 8px; margin-bottom: 20px;"></div>
          
          <form id="passwordForm" onsubmit="changePassword(event)">
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 6px; color: #374151; font-weight: 500;">Current Password</label>
              <input type="password" id="currentPassword" required
                style="width: 100%; padding: 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 6px; color: #374151; font-weight: 500;">New Password</label>
              <input type="password" id="newPassword" required
                style="width: 100%; padding: 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div style="margin-bottom: 24px;">
              <label style="display: block; margin-bottom: 6px; color: #374151; font-weight: 500;">Confirm New Password</label>
              <input type="password" id="confirmPassword" required
                style="width: 100%; padding: 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px;">
            </div>
            
            <button type="submit" 
              style="background: #4f46e5; color: white; padding: 12px 24px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
              <i class="fas fa-save"></i> Update Password
            </button>
          </form>
          
          <div style="margin-top: 40px; padding-top: 24px; border-top: 2px solid #e5e7eb;">
            <h3 style="color: #1f2937; margin-bottom: 16px;"><i class="fas fa-crown"></i> Manage Paid Users</h3>
            <p style="color: #6b7280; margin-bottom: 16px;">When users pay via Till Number 8330682 and contact celestakim018@gmail.com, their access will be upgraded here.</p>
            <button onclick="loadPaidUsers()" style="background: #10b981; color: white; padding: 12px 24px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
              <i class="fas fa-users"></i> View Paid Users
            </button>
            <div id="paidUsersList" style="margin-top: 20px;"></div>
          </div>
      </td>
    </tr>
  `;
  
  document.querySelector('.card-title').textContent = 'Settings';
}

// Load paid users for admin
async function loadPaidUsers() {
  const listContainer = document.getElementById('paidUsersList');
  listContainer.innerHTML = '<p><i class="fas fa-spinner fa-spin"></i> Loading...</p>';
  
  try {
    const response = await fetch('/api/admin-users');
    if (!response.ok) throw new Error('Failed to load users');
    
    const users = await response.json();
    
    if (!users || users.length === 0) {
      listContainer.innerHTML = `
        <p style="color: #6b7280; margin-bottom: 16px;">No users found.</p>
        <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 16px;">
          <h4 style="color: #92400e; margin-bottom: 12px;">Add Paid User</h4>
          <p style="color: #78350f; font-size: 13px; margin-bottom: 12px;">Enter user's email after they have paid via Till 8330682.</p>
          <div style="display: flex; gap: 8px;">
            <input type="email" id="upgradeUserEmail" placeholder="user@email.com" 
              style="flex: 1; padding: 10px; border: 1px solid #d1d5db; border-radius: 6px;">
            <button onclick="upgradeUser()" style="background: #10b981; color: white; padding: 10px 16px; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">
              <i class="fas fa-plus"></i> Add
            </button>
          </div>
        </div>
      `;
      return;
    }
    
    const paidUsers = users.filter(u => u.is_paid === 1);
    
    let html = `
      <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <h4 style="color: #92400e; margin-bottom: 12px;">Add New Paid User</h4>
        <p style="color: #78350f; font-size: 13px; margin-bottom: 12px;">Enter user's email after they have paid via Till 8330682.</p>
        <div style="display: flex; gap: 8px;">
          <input type="email" id="upgradeUserEmail" placeholder="user@email.com" 
            style="flex: 1; padding: 10px; border: 1px solid #d1d5db; border-radius: 6px;">
          <button onclick="upgradeUser()" style="background: #10b981; color: white; padding: 10px 16px; border: none; border-radius: 6px; cursor: pointer; font-weight: 500;">
            <i class="fas fa-plus"></i> Add
          </button>
        </div>
      </div>
    `;
    
    if (paidUsers.length > 0) {
      html += `
        <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
          <thead>
            <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
              <th style="padding: 12px; text-align: left; font-size: 12px; color: #6b7280;">Email</th>
              <th style="padding: 12px; text-align: left; font-size: 12px; color: #6b7280;">Last Activity</th>
              <th style="padding: 12px; text-align: left; font-size: 12px; color: #6b7280;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${paidUsers.map(u => `
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 12px; font-weight: 500;">${escapeHtml(u.user_email)}</td>
                <td style="padding: 12px;">${u.download_date}</td>
                <td style="padding: 12px;"><span style="background: #d1fae5; color: #065f46; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 500;"><i class="fas fa-crown"></i> Premium</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
    
    listContainer.innerHTML = html;
  } catch (error) {
    console.error('Error loading paid users:', error);
    listContainer.innerHTML = '<p style="color: #ef4444;">Failed to load users</p>';
  }
}

// Upgrade user to paid
async function upgradeUser() {
  const email = document.getElementById('upgradeUserEmail').value;
  
  if (!email) {
    alert('Please enter an email address');
    return;
  }
  
  try {
    const response = await fetch('/api/upgrade-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userEmail: email })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      alert('User upgraded to premium successfully!');
      loadPaidUsers(); // Refresh the list
    } else {
      alert('Error: ' + data.error);
    }
  } catch (error) {
    console.error('Error upgrading user:', error);
    alert('Failed to upgrade user');
  }
}

// Change password function
async function changePassword(event) {
  event.preventDefault();
  
  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const messageDiv = document.getElementById('passwordMessage');
  
  try {
    const response = await fetch('/api/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      messageDiv.style.display = 'block';
      messageDiv.style.background = '#d1fae5';
      messageDiv.style.color = '#065f46';
      messageDiv.textContent = data.message;
      document.getElementById('passwordForm').reset();
    } else {
      messageDiv.style.display = 'block';
      messageDiv.style.background = '#fee2e2';
      messageDiv.style.color = '#991b1b';
      messageDiv.textContent = data.error;
    }
  } catch (error) {
    messageDiv.style.display = 'block';
    messageDiv.style.background = '#fee2e2';
    messageDiv.style.color = '#991b1b';
    messageDiv.textContent = 'An error occurred. Please try again.';
  }
}

// Open new signature page
function openNewSignature() {
  window.location.href = '/';
}

// Utility: Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Utility: Format date
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Utility: Format relative time
function formatRelativeTime(dateStr) {
  if (!dateStr) return '-';
  
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  
  return formatDate(dateStr);
}

// Utility: Animate number
function animateNumber(elementId, target) {
  const element = document.getElementById(elementId);
  const start = parseInt(element.textContent) || 0;
  const duration = 1000;
  const startTime = performance.now();
  
  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + (target - start) * easeOut);
    
    element.textContent = current;
    
    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }
  
  requestAnimationFrame(update);
}

// Utility: Show toast
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.style.display = 'block';
  
  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}
