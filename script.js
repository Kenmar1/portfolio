// Update these details and use image files inside your website folder.
const personalInfo = {
  name: 'Kenmar',
  email: 'kenmarcopag00@gmail.com',
  facebook: 'https://www.facebook.com/your-profile',
  instagram: 'https://www.instagram.com/your-profile'
};

// Add permanent gallery files here, or upload photos from a project popup.
const projects = Array.from({ length: 2 }, (_, index) => ({
  title: `Project ${String(index + 1).padStart(2, '0')}`,
  description: 'Add your project description in script.js.',
  image: '',
  gallery: [],
  projectUrl: '',
  githubUrl: '',
  technologies: ''
}));
let nextPhotoId = 0;
const createPhotoId = () => `photo-${++nextPhotoId}`;
projects.forEach((project) => {
  project.gallery = (project.gallery || []).map((photo) => (
    typeof photo === 'string'
      ? { src: photo, name: photo.split(/[\\/]/).pop() || 'Project photo', type: 'image/*', id: createPhotoId() }
      : { ...photo, type: photo.type || 'image/*', id: photo.id || createPhotoId() }
  ));
  if (!project.coverPhotoId && project.image) {
    project.coverPhotoId = project.gallery.find((photo) => photo.src === project.image)?.id || null;
  }
});

const projectsGrid = document.querySelector('#projects-grid');
const imageViewer = document.querySelector('#image-viewer');
let previouslyFocused;
let activeProjectIndex = null;
let activePhotoIndex = 0;
let isProjectGalleryViewer = false;
const projectModal = document.querySelector('#project-modal');
const projectGallery = document.querySelector('#project-gallery');
const galleryUpload = document.querySelector('#project-gallery-upload');
const profileSaveStatus = document.querySelector('#profile-save-status');
let storageError = null;

function openPortfolioDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('student-portfolio', 1);
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore('saved-content', { keyPath: 'key' });
    }, { once: true });
    request.addEventListener('success', () => resolve(request.result), { once: true });
    request.addEventListener('error', () => reject(request.error || new Error('Could not open browser storage.')), { once: true });
  });
}

function readStoredValue(store, key) {
  return new Promise((resolve, reject) => {
    const request = store.get(key);
    request.addEventListener('success', () => resolve(request.result), { once: true });
    request.addEventListener('error', () => reject(request.error || new Error('Could not load saved portfolio content.')), { once: true });
  });
}

function saveStoredValue(key, value) {
  return new Promise((resolve, reject) => {
    const transaction = portfolioDatabase.transaction('saved-content', 'readwrite');
    transaction.objectStore('saved-content').put({ key, value });
    transaction.addEventListener('complete', resolve, { once: true });
    transaction.addEventListener('error', () => reject(transaction.error || new Error('Could not save portfolio content.')), { once: true });
    transaction.addEventListener('abort', () => reject(transaction.error || new Error('Saving portfolio content was interrupted.')), { once: true });
  });
}

let portfolioDatabase;
const storageReady = openPortfolioDatabase()
  .then(async (database) => {
    portfolioDatabase = database;
    const transaction = database.transaction('saved-content', 'readonly');
    const store = transaction.objectStore('saved-content');
    const savedContent = await Promise.all([
      readStoredValue(store, 'profile'),
      ...projects.map((_, index) => readStoredValue(store, `project-${index}`))
    ]);
    const savedProfile = savedContent[0];
    if (savedProfile?.value) {
      const profileImage = document.querySelector('#profile-image');
      profileImage.src = savedProfile.value;
      profileImage.hidden = false;
      document.querySelector('#profile-placeholder').hidden = true;
    }
    for (let index = 0; index < projects.length; index += 1) {
      const savedProject = savedContent[index + 1];
      if (!savedProject?.value) continue;
      const project = projects[index];
      const stored = savedProject.value;
      const savedPhotos = Array.isArray(stored.gallery) ? stored.gallery : [];
      const savedSources = new Set(savedPhotos.map((photo) => photo.src));
      project.gallery = [...savedPhotos, ...project.gallery.filter((photo) => !savedSources.has(photo.src))];
      project.image = stored.image || project.image;
      project.coverPhotoId = stored.coverPhotoId || project.coverPhotoId;
    }
    renderProjects();
    return database;
  })
  .catch((error) => {
    storageError = error;
    profileSaveStatus.textContent = `Auto-save is unavailable: ${error.message}`;
    return null;
  });

async function saveProject(index) {
  await storageReady;
  if (!portfolioDatabase) throw storageError || new Error('Browser storage is unavailable.');
  const project = projects[index];
  await saveStoredValue(`project-${index}`, {
    gallery: project.gallery,
    image: project.image,
    coverPhotoId: project.coverPhotoId
  });
}

async function saveProjectAndReport(index) {
  try {
    await saveProject(index);
    if (activeProjectIndex === index) {
      document.querySelector('#gallery-status').textContent = 'Saved automatically in this browser.';
    }
  } catch (error) {
    if (activeProjectIndex === index) {
      document.querySelector('#gallery-status').textContent = `Auto-save failed: ${error.message}`;
    }
  }
}

document.querySelectorAll('[data-name]').forEach((element) => {
  element.textContent = personalInfo.name;
});
document.title = `${personalInfo.name} | BSIT Student Portfolio`;
document.querySelector('#email-text').textContent = personalInfo.email;
document.querySelector('#email-link').href = `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(personalInfo.email)}`;
document.querySelector('#facebook-link').href = personalInfo.facebook;
document.querySelector('#instagram-link').href = personalInfo.instagram;
document.querySelector('#year').textContent = new Date().getFullYear();

function createProjectCover(project, index) {
  if (project.image) {
    const image = document.createElement('img');
    image.className = 'project-image';
    image.src = project.image;
    image.alt = project.title ? `${project.title} project` : `Project ${index + 1} photo`;
    return image;
  }
  const placeholder = document.createElement('span');
  placeholder.className = 'project-image-placeholder';
  placeholder.textContent = 'ADD PROJECT PHOTO';
  return placeholder;
}

function renderProjects() {
  projectsGrid.replaceChildren();
  projects.forEach((project, index) => {
    const card = document.createElement('article');
    card.className = 'project-card';
    card.dataset.projectCard = index;
    const imageButton = document.createElement('button');
    imageButton.className = 'project-image-button';
    imageButton.type = 'button';
    imageButton.setAttribute('aria-label', `View ${project.title || `project ${index + 1}`} details`);
    imageButton.append(createProjectCover(project, index));
    const content = document.createElement('div');
    content.className = 'project-content';
    if (project.title) {
      const title = document.createElement('h3');
      title.textContent = project.title;
      content.append(title);
    }
    if (project.description) {
      const description = document.createElement('p');
      description.className = 'project-description';
      description.textContent = project.description;
      content.append(description);
    }
    const viewButton = document.createElement('button');
    viewButton.className = 'view-project-button';
    viewButton.type = 'button';
    viewButton.innerHTML = 'View Project <span aria-hidden="true">→</span>';
    content.append(viewButton);
    card.append(imageButton, content);
    projectsGrid.append(card);
  });
}

function updateProjectCover(index) {
  const card = projectsGrid.querySelector(`[data-project-card="${index}"]`);
  const imageButton = card?.querySelector('.project-image-button');
  if (imageButton) imageButton.replaceChildren(createProjectCover(projects[index], index));
}

function createPdfPreview(source, title, className = '') {
  const preview = document.createElement('iframe');
  preview.className = `pdf-document-preview ${className}`.trim();
  preview.src = `${source}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH`;
  preview.title = `Preview of ${title}`;
  preview.setAttribute('aria-hidden', 'true');
  preview.tabIndex = -1;
  return preview;
}

renderProjects();

const menuButton = document.querySelector('.menu-button');
const navLinks = document.querySelector('.nav-links');
menuButton.addEventListener('click', () => {
  const isOpen = navLinks.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
  menuButton.textContent = isOpen ? '×' : '☰';
});
navLinks.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    menuButton.textContent = '☰';
  });
});

function getProjectPhotos(project) {
  const photos = (project.gallery || []).map((photo, galleryIndex) => ({
    ...photo,
    name: photo.name || `Project photo ${galleryIndex + 1}`,
    type: photo.type || 'image/*',
    galleryIndex
  }));
  if (project.image && !photos.some((photo) => photo.id === project.coverPhotoId)) {
    photos.unshift({ src: project.image, name: 'Project cover', type: 'image/*', id: 'cover', galleryIndex: -1 });
  }
  return photos;
}

function getUploadFileType(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'application/pdf';
  if (file.type.startsWith('image/')) return 'image/*';
  return '';
}

function updateProjectCoverFrom(project, photo) {
  const cover = photo?.type !== 'application/pdf'
    ? photo
    : project.gallery.find((galleryPhoto) => galleryPhoto.type !== 'application/pdf');
  project.image = cover?.src || '';
  project.coverPhotoId = cover?.id || null;
}

function renderProjectGallery() {
  if (activeProjectIndex === null) return;
  const project = projects[activeProjectIndex];
  document.querySelector('#gallery-title').textContent = project.title;
  document.querySelector('#gallery-description').textContent = project.description;
  const photos = getProjectPhotos(project);
  document.querySelector('#gallery-count').textContent = `${photos.length} ${photos.length === 1 ? 'file' : 'files'}`;
  document.querySelector('#gallery-empty').hidden = photos.length > 0;
  document.querySelector('#gallery-status').textContent = '';
  projectGallery.replaceChildren();

  photos.forEach((photo, index) => {
    const item = document.createElement('article');
    item.className = 'gallery-photo';
    const viewButton = document.createElement('button');
    viewButton.className = 'gallery-photo-view';
    viewButton.type = 'button';
    viewButton.dataset.photoIndex = index;
    viewButton.setAttribute('aria-label', `View gallery item ${index + 1}`);
    if (photo.type === 'application/pdf') {
      viewButton.append(createPdfPreview(photo.src, photo.name, 'gallery-pdf-preview'));
    } else {
      const image = document.createElement('img');
      image.src = photo.src;
      image.alt = photo.name;
      viewButton.append(image);
    }

    const actions = document.createElement('div');
    actions.className = 'gallery-photo-actions';
    const isCover = project.coverPhotoId ? photo.id === project.coverPhotoId : photo.src === project.image;
    const coverButton = document.createElement('button');
    coverButton.className = 'gallery-photo-action';
    coverButton.type = 'button';
    coverButton.dataset.coverIndex = index;
    coverButton.textContent = isCover ? 'Cover photo' : 'Set as cover';
    coverButton.disabled = isCover || photo.type === 'application/pdf';
    coverButton.hidden = photo.type === 'application/pdf';
    const removeButton = document.createElement('button');
    removeButton.className = 'gallery-photo-action remove-photo';
    removeButton.type = 'button';
    removeButton.dataset.removeIndex = index;
    removeButton.dataset.galleryIndex = photo.galleryIndex;
    removeButton.textContent = 'Remove';
    const replaceButton = document.createElement('button');
    replaceButton.className = 'gallery-photo-action';
    replaceButton.type = 'button';
    replaceButton.dataset.replaceIndex = index;
    replaceButton.textContent = 'Replace';
    const replaceInput = document.createElement('input');
    replaceInput.className = 'gallery-replace-input';
    replaceInput.type = 'file';
    replaceInput.accept = 'image/*,application/pdf,.pdf';
    replaceInput.hidden = true;
    replaceInput.dataset.replaceInput = index;
    actions.append(coverButton, replaceButton, removeButton, replaceInput);
    item.append(viewButton, actions);
    projectGallery.append(item);
  });
}

function readGalleryFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        const type = getUploadFileType(file);
        const source = type === 'application/pdf' && !reader.result.startsWith('data:application/pdf;')
          ? `data:application/pdf;base64,${reader.result.slice(reader.result.indexOf(',') + 1)}`
          : reader.result;
        resolve({
        src: source,
        name: file.name,
        type,
        id: createPhotoId()
      });
      } else reject(new Error(`Could not read ${file.name}.`));
    }, { once: true });
    reader.addEventListener('error', () => reject(reader.error || new Error(`Could not read ${file.name}.`)), { once: true });
    reader.readAsDataURL(file);
  });
}

function openProject(index) {
  const project = projects[index];
  if (!project) return;
  previouslyFocused = document.activeElement;
  activeProjectIndex = index;
  renderProjectGallery();
  projectModal.classList.add('is-open');
  projectModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  projectModal.querySelector('.modal-close').focus();
}

function closeProject() {
  if (imageViewer.classList.contains('is-open') && isProjectGalleryViewer) closeViewer();
  projectModal.classList.remove('is-open');
  projectModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  activeProjectIndex = null;
  previouslyFocused?.focus();
}

projectsGrid.addEventListener('click', async (event) => {
  await storageReady;
  const card = event.target.closest('.project-card');
  if (card) openProject(Number(card.dataset.projectCard));
});
projectModal.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', closeProject));

const viewerPrevious = document.querySelector('.viewer-previous');
const viewerNext = document.querySelector('.viewer-next');

function updateProjectViewer() {
  const photos = getProjectPhotos(projects[activeProjectIndex]);
  if (!photos.length) {
    closeViewer();
    return;
  }
  activePhotoIndex = (activePhotoIndex + photos.length) % photos.length;
  const photo = photos[activePhotoIndex];
  document.querySelector('#viewer-title').textContent = '';
  const viewerImage = document.querySelector('#viewer-image');
  const viewerPdf = document.querySelector('#viewer-pdf');
  if (photo.type === 'application/pdf') {
    viewerImage.hidden = true;
    viewerPdf.hidden = false;
    viewerPdf.title = photo.name;
    viewerPdf.src = photo.src;
  } else {
    viewerPdf.hidden = true;
    viewerPdf.removeAttribute('src');
    viewerImage.hidden = false;
    viewerImage.src = photo.src;
    viewerImage.alt = photo.name;
  }
  document.querySelector('#viewer-count').textContent = `${activePhotoIndex + 1} / ${photos.length}`;
  viewerPrevious.disabled = photos.length < 2;
  viewerNext.disabled = photos.length < 2;
}

function showProjectPhoto(index) {
  activePhotoIndex = index;
  isProjectGalleryViewer = true;
  viewerPrevious.hidden = false;
  viewerNext.hidden = false;
  updateProjectViewer();
  imageViewer.classList.add('is-open');
  imageViewer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  imageViewer.querySelector('.viewer-close').focus();
}

function closeViewer() {
  imageViewer.classList.remove('is-open');
  imageViewer.setAttribute('aria-hidden', 'true');
  document.querySelector('#viewer-pdf').hidden = true;
  document.querySelector('#viewer-pdf').removeAttribute('src');
  document.querySelector('#viewer-image').hidden = false;
  if (isProjectGalleryViewer && projectModal.classList.contains('is-open')) {
    isProjectGalleryViewer = false;
    projectModal.querySelector('.modal-close').focus();
  } else {
    isProjectGalleryViewer = false;
    document.body.classList.remove('modal-open');
  }
}

imageViewer.querySelectorAll('[data-close-viewer]').forEach((button) => button.addEventListener('click', closeViewer));
viewerPrevious.addEventListener('click', () => {
  activePhotoIndex -= 1;
  updateProjectViewer();
});
viewerNext.addEventListener('click', () => {
  activePhotoIndex += 1;
  updateProjectViewer();
});

document.addEventListener('keydown', (event) => {
  if (imageViewer.classList.contains('is-open') && isProjectGalleryViewer) {
    if (event.key === 'ArrowLeft') {
      activePhotoIndex -= 1;
      updateProjectViewer();
    } else if (event.key === 'ArrowRight') {
      activePhotoIndex += 1;
      updateProjectViewer();
    } else if (event.key === 'Escape') {
      closeViewer();
    }
  } else if (event.key === 'Escape') {
    closeProject();
  }
});

projectGallery.addEventListener('click', async (event) => {
  const replaceButton = event.target.closest('[data-replace-index]');
  if (replaceButton) {
    projectGallery.querySelector(`[data-replace-input="${replaceButton.dataset.replaceIndex}"]`).click();
    return;
  }
  const removeButton = event.target.closest('[data-remove-index]');
  if (removeButton) {
    const project = projects[activeProjectIndex];
    const photo = getProjectPhotos(project)[Number(removeButton.dataset.removeIndex)];
    if (photo.galleryIndex >= 0) project.gallery.splice(photo.galleryIndex, 1);
    if (project.coverPhotoId === photo.id || (photo.galleryIndex === -1 && project.image === photo.src)) {
      updateProjectCoverFrom(project, project.gallery.find((galleryPhoto) => galleryPhoto.type !== 'application/pdf'));
    }
    updateProjectCover(activeProjectIndex);
    renderProjectGallery();
    await saveProjectAndReport(activeProjectIndex);
    return;
  }
  const coverButton = event.target.closest('[data-cover-index]');
  if (coverButton) {
    const photo = getProjectPhotos(projects[activeProjectIndex])[Number(coverButton.dataset.coverIndex)];
    updateProjectCoverFrom(projects[activeProjectIndex], photo);
    updateProjectCover(activeProjectIndex);
    renderProjectGallery();
    await saveProjectAndReport(activeProjectIndex);
    return;
  }
  const photoButton = event.target.closest('[data-photo-index]');
  if (photoButton) showProjectPhoto(Number(photoButton.dataset.photoIndex));
});

galleryUpload.addEventListener('change', async (event) => {
  const selectedFiles = Array.from(event.target.files || []);
  const files = selectedFiles.filter((file) => getUploadFileType(file));
  const rejectedCount = selectedFiles.length - files.length;
  if (activeProjectIndex === null || !selectedFiles.length) return;
  const projectIndex = activeProjectIndex;
  const project = projects[projectIndex];
  const uploadLabel = document.querySelector('.gallery-upload');
  if (!files.length) {
    document.querySelector('#gallery-status').textContent = 'Choose image or PDF files to add to this project gallery.';
    event.target.value = '';
    return;
  }
  uploadLabel.classList.add('is-loading');
  document.querySelector('#gallery-status').textContent = `Adding ${files.length} ${files.length === 1 ? 'file' : 'files'}…`;
  const errors = [];
  let addedCount = 0;
  try {
    for (const file of files) {
      try {
        const photo = await readGalleryFile(file);
        project.gallery.push(photo);
        if (!project.image && photo.type !== 'application/pdf') {
          project.image = photo.src;
          project.coverPhotoId = photo.id;
        }
        addedCount += 1;
      } catch (error) {
        errors.push(error.message);
      }
    }
    updateProjectCover(projectIndex);
    if (addedCount) {
      try {
        await saveProject(projectIndex);
      } catch (error) {
        errors.push(`Auto-save failed: ${error.message}`);
      }
    }
    if (activeProjectIndex === projectIndex) {
      renderProjectGallery();
      const messages = [];
      if (addedCount) messages.push(`Added ${addedCount} ${addedCount === 1 ? 'file' : 'files'}.`);
      if (rejectedCount) messages.push(`Skipped ${rejectedCount} unsupported ${rejectedCount === 1 ? 'file' : 'files'}.`);
      if (errors.length) messages.push(errors.join(' '));
      if (addedCount && !errors.some((message) => message.startsWith('Auto-save failed:'))) {
        messages.push('Saved automatically in this browser.');
      }
      document.querySelector('#gallery-status').textContent = messages.join(' ');
    }
  } finally {
    uploadLabel.classList.remove('is-loading');
    event.target.value = '';
  }
});

projectGallery.addEventListener('change', async (event) => {
  const input = event.target.closest('[data-replace-input]');
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  if (!getUploadFileType(file)) {
    document.querySelector('#gallery-status').textContent = 'Choose an image or PDF file to replace this gallery item.';
    return;
  }
  const projectIndex = activeProjectIndex;
  if (projectIndex === null) return;
  const project = projects[projectIndex];
  const currentPhoto = getProjectPhotos(project)[Number(input.dataset.replaceInput)];
  if (!currentPhoto) return;
  try {
    const replacement = await readGalleryFile(file);
    if (currentPhoto.galleryIndex >= 0) {
      project.gallery[currentPhoto.galleryIndex] = { ...replacement, id: currentPhoto.id };
    } else {
      project.gallery.unshift(replacement);
    }
    if (project.coverPhotoId === currentPhoto.id
      || (currentPhoto.galleryIndex === -1 && project.image === currentPhoto.src)
      || (!project.image && replacement.type !== 'application/pdf')) {
      updateProjectCoverFrom(project, replacement);
    }
    updateProjectCover(projectIndex);
    if (activeProjectIndex === projectIndex) renderProjectGallery();
    await saveProject(projectIndex);
    if (activeProjectIndex === projectIndex) {
      document.querySelector('#gallery-status').textContent = `Replaced with ${file.name}. Saved automatically in this browser.`;
    }
  } catch (error) {
    document.querySelector('#gallery-status').textContent = error.message;
  }
});

document.querySelector('#profile-upload').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file || !file.type.startsWith('image/')) return;
  try {
    const photo = await readGalleryFile(file);
    const profileImage = document.querySelector('#profile-image');
    profileImage.src = photo.src;
    profileImage.hidden = false;
    document.querySelector('#profile-placeholder').hidden = true;
    await storageReady;
    if (!portfolioDatabase) throw storageError || new Error('Browser storage is unavailable.');
    await saveStoredValue('profile', photo.src);
    profileSaveStatus.textContent = 'Profile photo saved automatically in this browser.';
  } catch (error) {
    profileSaveStatus.textContent = `Auto-save failed: ${error.message}`;
  } finally {
    event.target.value = '';
  }
});
