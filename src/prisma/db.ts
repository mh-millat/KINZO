// import 'dotenv/config';
// import mongo from '@prisma/orm-mongo/runtime';
// import { contractFromJson } from '@prisma/orm-mongo/static';
// import type { Contract } from './contract.d.js';
// import contractJson from './contract.json' with { type: 'json' };

// export const contract = contractFromJson<Contract>(contractJson);

// export const db = mongo({
//   contract,
//   url: process.env['DATABASE_URL']!,
// });


//notun file


import "server-only";

import mongo from "@prisma/orm-mongo/runtime";
import { contractFromJson } from "@prisma/orm-mongo/static";

import type { Contract } from "./contract.d";
import contractJson from "./contract.json" with {
  type: "json",
};

import { mongoClient } from "@/lib/database/mongodb";
import { env } from "@/lib/config/env";

export const contract =
  contractFromJson<Contract>(contractJson);

export const db = mongo({
  contract,
  mongoClient,
  dbName: env.MONGODB_DB_NAME,
});
