import { useProject } from '../store/ProjectContext';

export function useImportVideo() {
  const { dispatch } = useProject();

  const importVideo = async () => {
    const result = await window.electronAPI.importVideo();
    if (!result) return;  // User canceled

    result.forEach(file => {
      // Extract filename from path
      const pathParts = file.filePath.split('/');
      const filename = pathParts[pathParts.length - 1];
      
      const mediaItem = {
        id: crypto.randomUUID(),
        type: 'imported' as const,
        name: filename,
        filePath: file.filePath,
        duration: file.duration,
        resolution: file.resolution,
        frameRate: file.frameRate,
        timestamp: new Date().toISOString()
      };

      dispatch({ type: 'ADD_MEDIA_ITEM', payload: mediaItem });
    });
  };

  return { importVideo };
}

