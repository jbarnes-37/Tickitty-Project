#!/bin/bash
/usr/lib/postgresql/18/bin/pg_ctl -D /home/wm56/Desktop/TAT_DB -l /home/wm56/Desktop/TAT_DB/postgresql.log -o "-p 5433 -k /home/wm56/Desktop/TAT_DB" start
