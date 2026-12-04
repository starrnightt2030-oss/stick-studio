import { describe, expect, it } from 'vitest';
import { buildStoryboardPrompt, extractJson, normalizeProject } from '../src/engine/prompt';
import { buildTimeline, groupCaptions, splitSingleFile, toSrt } from '../src/engine/timeline';
import example from '../examples/procrastination.json';

describe('جسر ChatGPT/Gemini', () => {
  it('يطلّع JSON من رد فيه كلام وفواصل زيادة', () => {
    const reply = 'أكيد! ده الستوري بورد:\n```json\n{ "title": "تجربة", "scenes": [ { "type": "kinetic", "kinetic": { "main": "أهلا" }, }, ] }\n```\nبالتوفيق';
    const p = normalizeProject(extractJson(reply));
    expect(p.title).toBe('تجربة');
    expect(p.scenes[0].kinetic?.main).toBe('أهلا');
  });
  it('يصلّح القيم الغلط بدل ما يرفض', () => {
    const p = normalizeProject({ scenes: [{ type: 'dance', characters: [{ pose: 'fly', emotion: 'xx', x: 4 }], props: [{ kind: 'unicorn' }, { kind: 'clock' }] }, { type: 'chart', chart: { items: [{ label: 'أ', value: 5 }] } }] });
    expect(p.scenes[0].type).toBe('stick');
    expect(p.scenes[0].characters[0]).toMatchObject({ pose: 'stand', emotion: 'happy', x: 1 });
    expect(p.scenes[0].props.map((x) => x.kind)).toEqual(['clock']);
    expect(p.scenes[1].chart?.kind).toBe('number');
  });
  it('بيحافظ على إعدادات المشروع (الصوت والموسيقى)', () => {
    const p = normalizeProject(example);
    expect(p.music.file).toBe('ambient');
    expect(p.voice.voiceId).toBe('ar-EG-SalmaNeural');
    expect(p.scenes).toHaveLength(7);
  });
  it('البرومبت فيه القيم المسموحة والمقاس', () => {
    const s = buildStoryboardPrompt({ source: 'topic', text: 'الوقت', ratio: '9:16', minutes: 1, types: ['stick'], dialect: 'بالعامية المصرية' });
    expect(s).toContain('facepalm');
    expect(s).toContain('9:16');
    expect(s).toContain('«الوقت»');
  });
});

describe('التايم لاين', () => {
  const p = normalizeProject(example);
  it('مدة كل مشهد على الأقل 2.5 ثانية', () => {
    const tl = buildTimeline(p);
    expect(tl.scenes.every((s) => s.duration >= 2.5)).toBe(true);
    expect(tl.total).toBeCloseTo(tl.scenes.reduce((a, s) => a + s.duration, 0));
  });
  it('تقسيم ملف صوت واحد على المشاهد بيغطي الملف كله', () => {
    const { map, offsets } = splitSingleFile(p, 60);
    const sum = Object.values(map).reduce((a, x) => a + x.duration, 0);
    expect(sum).toBeCloseTo(60);
    expect(offsets[p.scenes[0].id]).toBe(0);
  });
  it('الترجمة بتتقسم وبتطلع SRT سليم', () => {
    const words = 'كلنا عندنا حاجة مهمة، وكلنا بنقول هعملها بعدين.'.split(' ').map((t, i) => ({ text: t, start: i * 0.4, end: i * 0.4 + 0.35 }));
    const caps = groupCaptions(words);
    expect(caps.length).toBeGreaterThan(1);
    expect(toSrt(caps)).toMatch(/^1\n00:00:00,000 --> /);
  });
});
