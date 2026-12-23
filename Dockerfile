RUN rm /etc/nginx/conf.d/default.conf
COPY Nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
EXPOSE 10000
CMD ["nginx", "-g", "daemon off;"]
