ThisBuild / scalaVersion := "3.3.4"
ThisBuild / version := "0.1.0"

val http4s = "0.23.30"
val doobie = "1.0.0-RC6"

lazy val root = (project in file("."))
  .enablePlugins(JavaAppPackaging)
  .settings(
    name := "yungquake",
    libraryDependencies ++= Seq(
      "org.http4s" %% "http4s-ember-server" % http4s,
      "org.http4s" %% "http4s-dsl" % http4s,
      "org.http4s" %% "http4s-circe" % http4s,
      "io.circe" %% "circe-generic" % "0.14.10",
      "org.tpolecat" %% "doobie-core" % doobie,
      "org.tpolecat" %% "doobie-postgres" % doobie,
      "org.tpolecat" %% "doobie-hikari" % doobie,
      "org.flywaydb" % "flyway-core" % "10.21.0",
      "org.flywaydb" % "flyway-database-postgresql" % "10.21.0",
      "org.postgresql" % "postgresql" % "42.7.4",
      "ch.qos.logback" % "logback-classic" % "1.5.12",
      "org.scalameta" %% "munit" % "1.0.2" % Test,
      "org.typelevel" %% "munit-cats-effect" % "2.0.0" % Test,
    ),
  )
