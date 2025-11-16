import { Module, Logger } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger('DatabaseModule');
        logger.log('Initializing database connection...');

        return {
          dialect: 'mysql',
          host: configService.get('database.host'),
          port: configService.get('database.port'),
          username: configService.get('database.username'),
          password: configService.get('database.password'),
          database: configService.get('database.database'),
          autoLoadModels: true,
          synchronize: false, // Set to true only in development for auto-sync
          logging: configService.get('database.logging')
            ? (sql: string) => logger.debug(sql)
            : false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
