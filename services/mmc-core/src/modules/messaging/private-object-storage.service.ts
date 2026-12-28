import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';

@Injectable()
export class PrivateObjectStorageService {
  private readonly root: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.root = config.get<string>('PRIVATE_STORAGE_ROOT') ?? join(tmpdir(), 'mmc-private-storage');
  }

  async put(objectKey: string, content: Buffer): Promise<void> {
    await mkdir(this.root, { recursive: true });
    await writeFile(this.resolveObjectPath(objectKey), content, { flag: 'wx' });
  }

  async read(objectKey: string): Promise<Buffer> {
    return readFile(this.resolveObjectPath(objectKey));
  }

  private resolveObjectPath(objectKey: string): string {
    const path = join(this.root, objectKey);
    const relativePath = relative(this.root, path);
    if (!relativePath || relativePath.startsWith('..') || isAbsolute(relativePath)) {
      throw new Error('Invalid private object key');
    }
    return path;
  }
}
