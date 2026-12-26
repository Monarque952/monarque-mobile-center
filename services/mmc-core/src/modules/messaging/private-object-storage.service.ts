import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

@Injectable()
export class PrivateObjectStorageService {
  private readonly root: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.root = config.get<string>('PRIVATE_STORAGE_ROOT') ?? join(tmpdir(), 'mmc-private-storage');
  }

  async put(objectKey: string, content: Buffer): Promise<void> {
    await mkdir(this.root, { recursive: true });
    await writeFile(join(this.root, objectKey), content, { flag: 'wx' });
  }

  async read(objectKey: string): Promise<Buffer> {
    return readFile(join(this.root, objectKey));
  }
}
