import React from 'react';
import { ExternalLink, Film, Volume2 } from 'lucide-react';
import { parseSafeVideoEmbed, sanitizeHttpsMediaUrl } from '../utils/validation';

interface MediaEmbedPlayerProps {
  audioUrl?: string;
  videoUrl?: string;
  title?: string;
}

export function MediaEmbedPlayer({ audioUrl, videoUrl, title }: MediaEmbedPlayerProps) {
  let cleanAudio = '';
  try {
    cleanAudio = sanitizeHttpsMediaUrl(audioUrl || '', 500);
  } catch {
    cleanAudio = '';
  }

  const parsedVideo = parseSafeVideoEmbed(videoUrl);

  if (!cleanAudio && !parsedVideo) {
    return null;
  }

  return (
    <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-4 sm:p-5 space-y-4 max-w-3xl">
      <p className="text-xs font-bold text-[#8B1E1E]">
        ❖ የድምጽ እና የቪዲዮ መርጃ (Audio / Video) ❖
      </p>

      {cleanAudio && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#143A6B]">
              <Volume2 className="w-4 h-4 text-[#8B1E1E]" />
              <span>የድምጽ ቅጂ (Audio)</span>
            </span>
            <a
              href={cleanAudio}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#0B53A6] hover:underline inline-flex items-center gap-1"
            >
              <span>በአዲስ መስኮት ክፈት</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <audio
            controls
            preload="metadata"
            src={cleanAudio}
            className="w-full h-10"
          >
            የእርስዎ ብራውዘር የድምጽ ማጫወቻውን አይደግፍም።
          </audio>
        </div>
      )}

      {parsedVideo && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#143A6B]">
              <Film className="w-4 h-4 text-[#8B1E1E]" />
              <span>የቪዲዮ ትምህርት / መዝሙር (Video)</span>
            </span>
            <a
              href={parsedVideo.kind === 'youtube' ? parsedVideo.externalUrl : parsedVideo.kind === 'direct_video' ? parsedVideo.src : parsedVideo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#0B53A6] hover:underline inline-flex items-center gap-1"
            >
              <span>በYouTube / ሊንክ ክፈት</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {parsedVideo.kind === 'youtube' && (
            <div className="aspect-video w-full rounded-md overflow-hidden border border-[#DFCFAF] bg-black">
              <iframe
                src={parsedVideo.embedUrl}
                title={title ? `${title} - ቪዲዮ` : 'የሰንበት ት/ቤት ቪዲዮ'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="w-full h-full border-0"
              />
            </div>
          )}

          {parsedVideo.kind === 'direct_video' && (
            <video
              controls
              preload="metadata"
              className="w-full rounded-md bg-black max-h-[380px] border border-[#DFCFAF]"
            >
              <source src={parsedVideo.src} />
              የእርስዎ ብራውዘር ይህን ቪዲዮ ማጫወት አይችልም።
            </video>
          )}

          {parsedVideo.kind === 'external' && (
            <div className="flex items-center justify-between gap-3 bg-[#FAF7F0] border border-[#DFCFAF] rounded p-3">
              <p className="text-xs text-[#52473A] truncate">{parsedVideo.url}</p>
              <a
                href={parsedVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded hover:bg-[#0F2D54] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>ቪዲዮውን ክፈት</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
