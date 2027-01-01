import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { loadConfig } from './config.js';

const { PORT } = loadConfig();
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();

const config = new DocumentBuilder()
  .setTitle('Music Room API')
  .addBearerAuth()
  .addSecurityRequirements('bearer')
  .build();
SwaggerModule.setup('docs', app, () =>
  SwaggerModule.createDocument(app, config),
);

await app.listen(PORT);
