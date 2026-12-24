FROM sbtscala/scala-sbt:eclipse-temurin-21.0.5_11_1.10.5_3.3.4 AS build
WORKDIR /app
COPY . .
RUN sbt stage

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/universal/stage ./
EXPOSE 8080
CMD ["bin/yungquake"]
